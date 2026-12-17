<?php
declare(strict_types=1);

namespace OCA\IfcViewer\Controller;

use OCP\AppFramework\Controller;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\Attribute\BruteForceProtection;
use OCP\AppFramework\Http\Attribute\FrontpageRoute;
use OCP\AppFramework\Http\Attribute\NoCSRFRequired;
use OCP\AppFramework\Http\Attribute\PublicPage;
use OCP\AppFramework\Http\RedirectResponse;
use OCP\AppFramework\Http\Response;
use OCP\AppFramework\Http\TemplateResponse;
use OCP\Files\File;
use OCP\Files\NotFoundException;
use OCP\IRequest;
use OCP\IURLGenerator;
use OCP\Share\Exceptions\ShareNotFound;
use OCP\Share\IManager;
use OCP\Share\IShare;

/** Página que abre directamente un IFC compartido por enlace público (pensada para los QR). */
class PublicViewerController extends Controller {

	public function __construct(
		IRequest $request,
		private IManager $shareManager,
		private IURLGenerator $urlGenerator,
	) {
		parent::__construct('ifcviewer', $request);
	}

	#[PublicPage]
	#[NoCSRFRequired]
	#[BruteForceProtection(action: 'ifcviewerShare')]
	#[FrontpageRoute(verb: 'GET', url: '/s/{token}')]
	public function show(string $token): Response {
		try {
			$share = $this->shareManager->getShareByToken($token);
		} catch (ShareNotFound) {
			return $this->notFound();
		}

		// Contraseña, carpetas y demás casos: los resuelve la página normal de Nextcloud
		$standard = new RedirectResponse(
			$this->urlGenerator->linkToRoute('files_sharing.sharecontroller.showShare', ['token' => $token])
		);
		if ($share->getShareType() !== IShare::TYPE_LINK || $share->getPassword() !== null) {
			return $standard;
		}

		try {
			$node = $share->getNode();
		} catch (NotFoundException) {
			return $this->notFound();
		}
		if (!$node instanceof File || strtolower(pathinfo($node->getName(), PATHINFO_EXTENSION)) !== 'ifc') {
			return $standard;
		}

		return new TemplateResponse('ifcviewer', 'public', [
			'source' => $this->urlGenerator->getAbsoluteURL('/public.php/dav/files/' . rawurlencode($token) . '/'),
		], TemplateResponse::RENDER_AS_BASE);
	}

	private function notFound(): Response {
		$response = new TemplateResponse('core', '404', [], TemplateResponse::RENDER_AS_GUEST, Http::STATUS_NOT_FOUND);
		$response->throttle();
		return $response;
	}
}
