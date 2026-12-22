<?php
declare(strict_types=1);

namespace OCA\IfcViewer\Controller;

use OCP\AppFramework\Controller;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\Attribute\FrontpageRoute;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\JSONResponse;
use OCP\Files\File;
use OCP\Files\Folder;
use OCP\Files\IRootFolder;
use OCP\IConfig;
use OCP\IRequest;
use OCP\ITempManager;
use OCP\IUserSession;
use Psr\Log\LoggerInterface;

/**
 * Guarda una federación (.ifcfed) como un único IFC unificado junto a ella.
 * La fusión la hace un script Python (IfcOpenShell) con baja prioridad y límite de tiempo.
 */
class UnifyController extends Controller {

	private const DEFAULT_PYTHON = '/opt/ifcviewer-venv/bin/python';
	private const TIMEOUT_SECONDS = 900;
	private const MAX_TOTAL_BYTES = 1_500_000_000;

	public function __construct(
		IRequest $request,
		private IRootFolder $rootFolder,
		private IUserSession $userSession,
		private IConfig $config,
		private ITempManager $tempManager,
		private LoggerInterface $logger,
	) {
		parent::__construct('ifcviewer', $request);
	}

	#[NoAdminRequired]
	#[FrontpageRoute(verb: 'POST', url: '/unify')]
	public function unify(string $path): JSONResponse {
		$user = $this->userSession->getUser();
		if ($user === null) {
			return $this->fail('forbidden', Http::STATUS_UNAUTHORIZED);
		}
		$python = $this->config->getAppValue('ifcviewer', 'python', self::DEFAULT_PYTHON);
		$script = dirname(__DIR__, 2) . '/bin/unify_ifc.py';
		if (!is_executable($python) || !is_file($script)) {
			return $this->fail('notInstalled', Http::STATUS_SERVICE_UNAVAILABLE);
		}

		$home = $this->rootFolder->getUserFolder($user->getUID());
		try {
			$definition = $home->get($path);
		} catch (\Throwable) {
			return $this->fail('notFound', Http::STATUS_NOT_FOUND);
		}
		if (!$definition instanceof File || strtolower(pathinfo($definition->getName(), PATHINFO_EXTENSION)) !== 'ifcfed') {
			return $this->fail('notFederation', Http::STATUS_BAD_REQUEST);
		}
		$parent = $definition->getParent();
		if (!$parent instanceof Folder || !$parent->isCreatable()) {
			return $this->fail('notWritable', Http::STATUS_FORBIDDEN);
		}

		$json = json_decode($definition->getContent(), true);
		$models = is_array($json) ? ($json['models'] ?? []) : [];
		if (!is_array($models) || count($models) === 0) {
			return $this->fail('emptyFederation', Http::STATUS_BAD_REQUEST);
		}

		$stem = pathinfo($definition->getName(), PATHINFO_FILENAME);
		// Nunca se sobrescribe: si ya existe se añade " (1)", " (2)"...
		$outputName = $stem . ' (unificado).ifc';
		for ($n = 1; $parent->nodeExists($outputName); $n++) {
			$outputName = $stem . ' (unificado) (' . $n . ').ifc';
		}

		// Un solo proceso a la vez: la fusión usa un núcleo entero
		$lock = fopen($this->tempManager->getTempBaseDir() . '/ifcviewer-unify.lock', 'c');
		if ($lock === false || !flock($lock, LOCK_EX | LOCK_NB)) {
			return $this->fail('busy', Http::STATUS_TOO_MANY_REQUESTS);
		}

		$temps = [];
		try {
			$inputs = [];
			$names = [];
			$total = 0;
			foreach ($models as $model) {
				$relative = is_array($model) ? (string)($model['path'] ?? '') : '';
				$node = $this->resolve($parent, $relative, $home);
				if (!$node instanceof File) {
					return $this->fail('missingModel', Http::STATUS_NOT_FOUND, ['file' => $relative]);
				}
				$total += $node->getSize();
				if ($total > self::MAX_TOTAL_BYTES) {
					return $this->fail('tooLarge', Http::STATUS_REQUEST_ENTITY_TOO_LARGE);
				}
				$temp = $this->tempManager->getTemporaryFile('.ifc');
				$temps[] = $temp;
				$source = $node->fopen('r');
				$target = fopen($temp, 'w');
				stream_copy_to_stream($source, $target);
				fclose($source);
				fclose($target);
				$inputs[] = $temp;
				$names[] = (string)($model['name'] ?? pathinfo($relative, PATHINFO_FILENAME));
			}

			$output = $this->tempManager->getTemporaryFile('.ifc');
			$temps[] = $output;
			$command = array_merge(
				['nice', '-n', '19', 'timeout', (string)self::TIMEOUT_SECONDS, $python, $script, $output],
				$inputs,
				['--names'],
				$names,
			);
			$process = proc_open($command, [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, null, ['PYTHONIOENCODING' => 'utf-8', 'PATH' => '/usr/bin:/bin']);
			if (!is_resource($process)) {
				return $this->fail('runFailed', Http::STATUS_INTERNAL_SERVER_ERROR);
			}
			$stdout = stream_get_contents($pipes[1]);
			$stderr = stream_get_contents($pipes[2]);
			fclose($pipes[1]);
			fclose($pipes[2]);
			$code = proc_close($process);

			$result = json_decode(trim((string)$stdout), true);
			if ($code !== 0 || !is_array($result) || empty($result['ok']) || filesize($output) === 0) {
				$this->logger->error('ifcviewer: fallo al unificar IFC', ['code' => $code, 'stderr' => substr((string)$stderr, -2000), 'app' => 'ifcviewer']);
				return $this->fail($code === 124 ? 'timeout' : 'runFailed', Http::STATUS_INTERNAL_SERVER_ERROR);
			}

			$handle = fopen($output, 'r');
			$parent->newFile($outputName, $handle);
			if (is_resource($handle)) {
				fclose($handle);
			}

			return new JSONResponse([
				'ok' => true,
				'name' => $outputName,
				'path' => rtrim((string)$home->getRelativePath($parent->getPath()), '/') . '/' . $outputName,
				'warnings' => $result['warnings'] ?? [],
				'unified' => $result['unified'] ?? [],
				'elements' => $result['elements'] ?? 0,
			]);
		} finally {
			$this->tempManager->clean();
			flock($lock, LOCK_UN);
			fclose($lock);
		}
	}

	/**
	 * Resuelve una ruta relativa a la carpeta de la federación (admite "../" y subcarpetas),
	 * sin salir nunca de la carpeta personal del usuario: un .ifcfed manipulado no puede
	 * alcanzar archivos de otros usuarios.
	 */
	private function resolve(Folder $base, string $relative, Folder $home): mixed {
		$homePath = rtrim($home->getPath(), '/') . '/';
		$inside = static fn (string $path): bool => str_starts_with(rtrim($path, '/') . '/', $homePath);
		$node = $base;
		$up = preg_match('#^(?:\.\./)+#', str_replace('\\', '/', $relative), $lead) ? substr_count($lead[0], '../') : 0;
		for ($i = 0; $i < $up; $i++) {
			$node = $node->getParent();
			if (!$node instanceof Folder || !$inside($node->getPath())) {
				return null;
			}
		}
		try {
			$tail = [];
			foreach (explode('/', str_replace('\\', '/', $relative)) as $segment) {
				if ($segment !== '' && $segment !== '.' && $segment !== '..') {
					$tail[] = $segment;
				}
			}
			$found = $node->get(implode('/', $tail));
			return $inside($found->getPath()) ? $found : null;
		} catch (\Throwable) {
			return null;
		}
	}

	private function fail(string $error, int $status, array $extra = []): JSONResponse {
		return new JSONResponse(['ok' => false, 'error' => $error] + $extra, $status);
	}
}
