<?php
declare(strict_types=1);

namespace OCA\IfcViewer\Migration;

use OCP\Files\IMimeTypeLoader;
use OCP\Migration\IOutput;
use OCP\Migration\IRepairStep;

/** Al desinstalar: deshace el registro de .ifc y .ifcfed. */
class UnregisterMimeTypes implements IRepairStep {

	public function __construct(
		private IMimeTypeLoader $mimeTypeLoader,
		private MimeTypeMapping $mapping,
	) {
	}

	public function getName(): string {
		return 'Unregister IFC file types';
	}

	public function run(IOutput $output): void {
		$fallback = $this->mimeTypeLoader->getId('application/octet-stream');
		foreach (array_keys($this->mapping->remove($output)) as $extension) {
			$this->mimeTypeLoader->updateFilecache($extension, $fallback);
		}
	}
}
