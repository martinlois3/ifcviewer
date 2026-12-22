<?php
declare(strict_types=1);

namespace OCA\IfcViewer\Controller;

use OCA\IfcViewer\Service\CommentStore;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\Attribute\FrontpageRoute;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\JSONResponse;
use OCP\Files\File;
use OCP\Files\IRootFolder;
use OCP\IRequest;
use OCP\IUserSession;

/** Comentarios para usuarios con sesión: leer requiere acceso al modelo; guardar, poder modificarlo. */
class CommentsController extends Controller {

	private const MAX_BYTES = 30_000_000;

	public function __construct(
		IRequest $request,
		private IRootFolder $rootFolder,
		private IUserSession $userSession,
		private CommentStore $store,
	) {
		parent::__construct('ifcviewer', $request);
	}

	#[NoAdminRequired]
	#[FrontpageRoute(verb: 'GET', url: '/api/comments')]
	public function show(string $path): JSONResponse {
		$model = $this->model($path);
		if ($model === null) {
			return new JSONResponse(['ok' => false], Http::STATUS_NOT_FOUND);
		}
		return new JSONResponse($this->store->load($model));
	}

	#[NoAdminRequired]
	#[FrontpageRoute(verb: 'PUT', url: '/api/comments')]
	public function update(string $path, array $data = [], int $revision = 0): JSONResponse {
		$model = $this->model($path);
		if ($model === null) {
			return new JSONResponse(['ok' => false], Http::STATUS_NOT_FOUND);
		}
		if (!$model->isUpdateable()) {
			return new JSONResponse(['ok' => false], Http::STATUS_FORBIDDEN);
		}
		if (!is_array($data['comments'] ?? null) || strlen((string)json_encode($data)) > self::MAX_BYTES) {
			return new JSONResponse(['ok' => false], Http::STATUS_BAD_REQUEST);
		}
		if (!$this->store->save($model->getId(), $data, $revision)) {
			return new JSONResponse(['ok' => false], Http::STATUS_CONFLICT);
		}
		return new JSONResponse(['revision' => $revision === 0 ? 1 : $revision + 1]);
	}

	private function model(string $path): ?File {
		$user = $this->userSession->getUser();
		if ($user === null) {
			return null;
		}
		try {
			$node = $this->rootFolder->getUserFolder($user->getUID())->get($path);
		} catch (\OCP\Files\NotFoundException|\OCP\Files\NotPermittedException) {
			return null;
		}
		$isModel = $node instanceof File && in_array(strtolower(pathinfo($node->getName(), PATHINFO_EXTENSION)), ['ifc', 'ifcfed'], true);
		return $isModel && $node->isReadable() ? $node : null;
	}
}
