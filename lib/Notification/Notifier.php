<?php
declare(strict_types=1);

namespace OCA\IfcViewer\Notification;

use OCP\IURLGenerator;
use OCP\L10N\IFactory;
use OCP\Notification\INotification;
use OCP\Notification\INotifier;
use OCP\Notification\UnknownNotificationException;

/** Texto del aviso de un comentario recibido desde un enlace público. */
class Notifier implements INotifier {

	public function __construct(
		private IFactory $l10nFactory,
		private IURLGenerator $urlGenerator,
	) {
	}

	public function getID(): string {
		return 'ifcviewer';
	}

	public function getName(): string {
		return 'IFC Viewer';
	}

	public function prepare(INotification $notification, string $languageCode): INotification {
		if ($notification->getApp() !== 'ifcviewer' || $notification->getSubject() !== 'public_comment') {
			throw new UnknownNotificationException();
		}
		$l = $this->l10nFactory->get('ifcviewer', $languageCode);
		$p = $notification->getSubjectParameters();
		$notification
			->setParsedSubject($l->t('%1$s commented on %2$s from a public link', [$p['author'], $p['file']]))
			->setIcon($this->urlGenerator->getAbsoluteURL($this->urlGenerator->imagePath('ifcviewer', 'app.svg')))
			->setLink($this->urlGenerator->linkToRouteAbsolute('files.viewcontroller.showFile', ['fileid' => $p['fileId']]));
		if ($notification->getMessage() === 'text') {
			$notification->setParsedMessage($notification->getMessageParameters()['text']);
		}
		return $notification;
	}
}
