<?php
declare(strict_types=1);

namespace OCA\IfcViewer\Listener;

use OCP\AppFramework\Http\EmptyContentSecurityPolicy;
use OCP\EventDispatcher\Event;
use OCP\EventDispatcher\IEventListener;
use OCP\Security\CSP\AddContentSecurityPolicyEvent;

/** web-ifc necesita compilar WebAssembly, también en enlaces públicos. */
class WasmCspListener implements IEventListener {
    public function handle(Event $event): void {
        if (!$event instanceof AddContentSecurityPolicyEvent) {
            return;
        }
        $csp = new EmptyContentSecurityPolicy();
        $csp->allowEvalWasm(true);
        $event->addPolicy($csp);
    }
}
