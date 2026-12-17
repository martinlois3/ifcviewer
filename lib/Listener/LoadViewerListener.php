<?php
declare(strict_types=1);

namespace OCA\IfcViewer\Listener;

use OCA\Viewer\Event\LoadViewer;
use OCP\EventDispatcher\Event;
use OCP\EventDispatcher\IEventListener;
use OCP\Util;

class LoadViewerListener implements IEventListener {

    public function handle(Event $event): void {
        if (!$event instanceof LoadViewer) {
            return;
        }

        Util::addScript(
            'ifcviewer',
            'ifcviewer',
            'viewer'
        );
    }
}
