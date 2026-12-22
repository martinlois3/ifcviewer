<?php
declare(strict_types=1);

namespace OCA\IfcViewer\AppInfo;

use OCA\IfcViewer\Listener\LoadViewerListener;

use OCP\AppFramework\App;
use OCP\AppFramework\Bootstrap\IBootstrap;
use OCP\AppFramework\Bootstrap\IBootContext;
use OCP\AppFramework\Bootstrap\IRegistrationContext;

use OCA\Viewer\Event\LoadViewer;

class Application extends App implements IBootstrap {

    public function __construct() {
        parent::__construct('ifcviewer');
    }

    public function register(IRegistrationContext $context): void {
        $context->registerEventListener(\OCP\Security\CSP\AddContentSecurityPolicyEvent::class, \OCA\IfcViewer\Listener\WasmCspListener::class);
        $context->registerEventListener(
            LoadViewer::class,
            LoadViewerListener::class
        );
        $context->registerNotifierService(\OCA\IfcViewer\Notification\Notifier::class);
    }

    public function boot(IBootContext $context): void {
    }
}
