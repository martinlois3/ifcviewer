<?php
declare(strict_types=1);

namespace OCA\IfcViewer\Migration;

use OCP\Files\IMimeTypeLoader;
use OCP\Migration\IOutput;
use OCP\Migration\IRepairStep;

/** Al instalar o actualizar: registra .ifc y .ifcfed y corrige los archivos ya subidos. */
class RegisterMimeTypes implements IRepairStep {

	public function __construct(
		private IMimeTypeLoader $mimeTypeLoader,
		private MimeTypeMapping $mapping,
	) {
	}

	public function getName(): string {
		return 'Register IFC file types';
	}

	public function run(IOutput $output): void {
		foreach ($this->mapping->add($output) as $extension => $mimeType) {
			$this->mimeTypeLoader->updateFilecache($extension, $this->mimeTypeLoader->getId($mimeType));
		}
	}
}
