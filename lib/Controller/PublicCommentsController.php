<?php
declare(strict_types=1);

namespace OCA\IfcViewer\Controller;

use OCP\AppFramework\Controller;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\Attribute\AnonRateLimit;
use OCP\AppFramework\Http\Attribute\BruteForceProtection;
use OCP\AppFramework\Http\Attribute\FrontpageRoute;
use OCP\AppFramework\Http\Attribute\NoCSRFRequired;
use OCP\AppFramework\Http\Attribute\PublicPage;
use OCP\AppFramework\Http\Attribute\UserRateLimit;
use OCP\AppFramework\Http\JSONResponse;
use OCP\Constants;
use OCP\Files\File;
use OCP\Files\Folder;
use OCP\IRequest;
use OCP\ITempManager;
use OCP\Notification\IManager as INotificationManager;
use OCP\Share\Exceptions\ShareNotFound;
use OCP\Share\IManager;
use OCP\Share\IShare;
use Psr\Log\LoggerInterface;

/**
 * Comentarios desde un enlace público sin contraseña. Solo funcionan si quien gestiona el modelo
 * los activó (publicComments en el .comentarios.json). El visitante ve y crea únicamente los
 * comentarios hechos desde enlaces públicos, nunca los internos.
 */
class PublicCommentsController extends Controller {

	private const MAX_PUBLIC_COMMENTS = 200;
	private const MAX_TEXT = 2000;
	private const MAX_NAME = 60;
	private const MAX_THUMBNAIL = 300_000;

	public function __construct(
		IRequest $request,
		private IManager $shareManager,
		private ITempManager $tempManager,
		private INotificationManager $notificationManager,
		private LoggerInterface $logger,
	) {
		parent::__construct('ifcviewer', $request);
	}

	#[PublicPage]
	#[NoCSRFRequired]
	#[BruteForceProtection(action: 'ifcviewerShare')]
	#[FrontpageRoute(verb: 'GET', url: '/s/{token}/comments')]
	public function index(string $token, string $path = ''): JSONResponse {
		$model = $this->model($token, $path);
		if ($model instanceof JSONResponse) {
			return $model;
		}
		$data = $this->read($model->getParent(), $this->sidecarName($model));
		if ($data === null || ($data['publicComments'] ?? false) !== true) {
			return new JSONResponse(['enabled' => false, 'comments' => []]);
		}
		$comments = [];
		foreach ($data['comments'] ?? [] as $comment) {
			if (($comment['public'] ?? false) === true && empty($comment['deleted'])) {
				$comments[] = $this->visible($comment);
			}
		}
		$config = array_intersect_key((array)($data['config'] ?? []), array_flip(['statuses', 'types', 'priorities']));
		return new JSONResponse(['enabled' => true, 'comments' => $comments, 'config' => (object)$config]);
	}

	#[PublicPage]
	#[AnonRateLimit(limit: 10, period: 600)]
	#[UserRateLimit(limit: 30, period: 600)]
	#[BruteForceProtection(action: 'ifcviewerShare')]
	#[FrontpageRoute(verb: 'POST', url: '/s/{token}/comments')]
	public function create(
		string $token,
		string $path = '',
		string $author = '',
		string $text = '',
		string $priority = '',
		mixed $point = null,
		mixed $camera = null,
		int $expressID = 0,
		string $globalId = '',
		string $elementName = '',
		string $thumbnail = '',
	): JSONResponse {
		$model = $this->model($token, $path);
		if ($model instanceof JSONResponse) {
			return $model;
		}

		$author = $this->line($author, self::MAX_NAME);
		$text = trim(mb_substr($text, 0, self::MAX_TEXT));
		$point = $this->numbers($point);
		if ($author === '' || $text === '' || !is_array($point)) {
			return $this->fail(Http::STATUS_BAD_REQUEST);
		}
		if (strlen($thumbnail) > self::MAX_THUMBNAIL || !preg_match('#^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$#D', $thumbnail)) {
			$thumbnail = '';
		}

		// Un solo escritor a la vez para que dos visitantes no se pisen
		$lock = fopen($this->tempManager->getTempBaseDir() . '/ifcviewer-comments-' . $model->getId() . '.lock', 'c');
		if ($lock === false || !flock($lock, LOCK_EX)) {
			return $this->fail(Http::STATUS_SERVICE_UNAVAILABLE);
		}
		try {
			$folder = $model->getParent();
			$name = $this->sidecarName($model);
			$data = $this->read($folder, $name);
			if ($data === null || ($data['publicComments'] ?? false) !== true) {
				return $this->fail(Http::STATUS_FORBIDDEN);
			}
			$comments = is_array($data['comments'] ?? null) ? $data['comments'] : [];
			$public = array_filter($comments, static fn ($c) => ($c['public'] ?? false) === true && empty($c['deleted']));
			if (count($public) >= self::MAX_PUBLIC_COMMENTS) {
				return $this->fail(Http::STATUS_TOO_MANY_REQUESTS);
			}
			$sidecar = $folder->get($name);
			if (!$sidecar instanceof File || !$sidecar->isUpdateable()) {
				return $this->fail(Http::STATUS_FORBIDDEN);
			}
			$now = gmdate('Y-m-d\TH:i:s.v\Z');
			$comment = [
				'id' => bin2hex(random_bytes(16)),
				'public' => true,
				'author' => $author,
				'authorId' => '',
				'created' => $now,
				'updated' => $now,
				'text' => $text,
				'resolved' => false,
				'status' => 'open',
				'type' => 'issue',
				'priority' => in_array($priority, ['high', 'medium', 'low'], true) ? $priority : '',
				'assignedTo' => '',
				'assignedName' => '',
				'dueDate' => '',
				'labels' => [],
				'replies' => [],
				'point' => $point,
				'camera' => $this->numbers($camera),
				'expressID' => max(0, $expressID),
				'globalId' => preg_match('/^[0-9A-Za-z_$]{22}$/D', $globalId) ? $globalId : '',
				'elementName' => $this->line($elementName, 200),
				'thumbnail' => $thumbnail !== '' ? $thumbnail : null,
			];
			$comments[] = $comment;
			$data['comments'] = $comments;
			$sidecar->putContent(json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
			$this->notify($token, $model, $comment);
			return new JSONResponse(['comment' => $this->visible($comment)], Http::STATUS_CREATED);
		} finally {
			flock($lock, LOCK_UN);
			fclose($lock);
		}
	}

	/** Avisa a quien creó el enlace y al propietario del archivo. Un fallo aquí no anula el comentario. */
	private function notify(string $token, File $model, array $comment): void {
		try {
			$share = $this->shareManager->getShareByToken($token);
			foreach (array_unique([$share->getSharedBy(), $share->getShareOwner()]) as $user) {
				$notification = $this->notificationManager->createNotification();
				$notification->setApp('ifcviewer')
					->setUser($user)
					->setDateTime(new \DateTime())
					->setObject('comment', $comment['id'])
					->setSubject('public_comment', ['author' => $comment['author'], 'file' => $model->getName(), 'fileId' => $model->getId()])
					->setMessage('text', ['text' => mb_substr($comment['text'], 0, 200)]);
				$this->notificationManager->notify($notification);
			}
		} catch (\Throwable $e) {
			$this->logger->warning('No se pudo notificar el comentario público', ['app' => 'ifcviewer', 'exception' => $e]);
		}
	}

	/** El IFC o federación al que da acceso el enlace, o la respuesta de error. */
	private function model(string $token, string $path): File|JSONResponse {
		try {
			$share = $this->shareManager->getShareByToken($token);
			if ($share->getShareType() !== IShare::TYPE_LINK
				|| $share->getPassword() !== null
				|| ($share->getPermissions() & Constants::PERMISSION_READ) === 0) {
				return $this->fail(Http::STATUS_FORBIDDEN);
			}
			$node = $share->getNode();
			if ($node instanceof Folder) {
				$segments = explode('/', $path);
				if (in_array('..', $segments, true)) {
					return $this->fail(Http::STATUS_NOT_FOUND);
				}
				$node = $node->get(trim($path, '/'));
			}
		} catch (ShareNotFound) {
			$response = $this->fail(Http::STATUS_NOT_FOUND);
			$response->throttle();
			return $response;
		} catch (\OCP\Files\NotFoundException) {
			return $this->fail(Http::STATUS_NOT_FOUND);
		}
		if (!$node instanceof File || !in_array(strtolower(pathinfo($node->getName(), PATHINFO_EXTENSION)), ['ifc', 'ifcfed'], true)) {
			return $this->fail(Http::STATUS_NOT_FOUND);
		}
		return $node;
	}

	private function sidecarName(File $model): string {
		return '.' . $model->getName() . '.comentarios.json';
	}

	private function read(Folder $folder, string $name): ?array {
		if (!$folder->nodeExists($name)) {
			return null;
		}
		$node = $folder->get($name);
		if (!$node instanceof File) {
			return null;
		}
		$data = json_decode($node->getContent(), true);
		return is_array($data) ? $data : null;
	}

	/** Campos que puede ver un visitante: sin usuarios internos, responsables ni etiquetas. */
	private function visible(array $comment): array {
		$fields = ['id', 'public', 'author', 'created', 'updated', 'text', 'resolved', 'status', 'type', 'priority',
			'point', 'camera', 'expressID', 'globalId', 'elementName', 'thumbnail'];
		$visible = array_intersect_key($comment, array_flip($fields));
		$visible['replies'] = array_map(
			static fn ($reply) => array_intersect_key((array)$reply, array_flip(['id', 'author', 'created', 'text'])),
			array_values((array)($comment['replies'] ?? [])),
		);
		return $visible;
	}

	/** Texto de una sola línea (los saltos romperían la lista de tareas de Deck). */
	private function line(string $text, int $max): string {
		return trim(mb_substr((string)preg_replace('/[\p{Cc}\s]+/u', ' ', $text), 0, $max));
	}

	/** Admite solo estructuras pequeñas de números y booleanos (punto y cámara). */
	private function numbers(mixed $value, int $depth = 0): mixed {
		if (is_bool($value) || is_int($value) || (is_float($value) && is_finite($value))) {
			return $value;
		}
		if (!is_array($value) || $depth > 3 || count($value) > 20) {
			return null;
		}
		$clean = [];
		foreach ($value as $key => $item) {
			$item = $this->numbers($item, $depth + 1);
			if ($item === null || strlen((string)$key) > 20) {
				return null;
			}
			$clean[$key] = $item;
		}
		return $clean;
	}

	private function fail(int $status): JSONResponse {
		return new JSONResponse(['ok' => false], $status);
	}
}
