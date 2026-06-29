<?php
declare(strict_types=1);

namespace OCA\IfcViewer\Listener;

use OCA\Viewer\Event\LoadViewer;
use OCP\EventDispatcher\Event;
use OCP\EventDispatcher\IEventListener;
use OCP\Util;

class LoadViewerListener implements IEventListener {

    public function handle(Event $event): void {

        file_put_contents(
            '/tmp/ifcviewer.log',
            date('c') . " LoadViewer\n",
            FILE_APPEND
        );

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
