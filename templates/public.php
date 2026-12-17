<?php
\OCP\Util::addScript('ifcviewer', 'ifcviewer-public');
?>
<style nonce="<?php p($_['cspNonce'] ?? '') ?>">
	#ifcviewer-public { position: fixed; inset: 0; z-index: 10000; background: #202020; }
</style>
<div id="ifcviewer-public" data-source="<?php p($_['source']); ?>"></div>
