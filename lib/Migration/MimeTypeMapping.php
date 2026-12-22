<?php
declare(strict_types=1);

namespace OCA\IfcViewer\Migration;

use OCP\Migration\IOutput;

/**
 * Lee y escribe config/mimetypemapping.json sin tocar las entradas ajenas.
 *
 * Nextcloud no ofrece API pública para registrar extensiones de forma permanente,
 * así que se usa la carpeta de configuración (\OC::$configDir).
 */
class MimeTypeMapping {

	public const TYPES = [
		'ifc' => 'application/x-step',
		'ifcfed' => 'application/x-ifcfed',
	];

	private const FILE = 'mimetypemapping.json';

	/** Añade las extensiones que falten. Devuelve las que quedan con el tipo de esta app. */
	public function add(IOutput $output): array {
		$mapping = $this->read($output);
		if ($mapping === null) {
			return [];
		}
		$ready = [];
		$changed = false;
		foreach (self::TYPES as $extension => $mimeType) {
			if (!isset($mapping[$extension])) {
				$mapping[$extension] = [$mimeType];
				$changed = true;
			} elseif (((array)$mapping[$extension])[0] !== $mimeType) {
				$output->warning("ifcviewer: .$extension ya está asociada a otro tipo en config/" . self::FILE . '; no se modifica.');
				continue;
			}
			$ready[$extension] = $mimeType;
		}
		if ($changed && !$this->write($mapping, $output)) {
			return [];
		}
		return $ready;
	}

	/** Quita solo las entradas que coinciden con las de esta app. Devuelve las quitadas. */
	public function remove(IOutput $output): array {
		$mapping = $this->read($output);
		if ($mapping === null) {
			return [];
		}
		$removed = [];
		foreach (self::TYPES as $extension => $mimeType) {
			if (isset($mapping[$extension]) && (array)$mapping[$extension] === [$mimeType]) {
				unset($mapping[$extension]);
				$removed[$extension] = $mimeType;
			}
		}
		if ($removed !== [] && !$this->write($mapping, $output)) {
			return [];
		}
		return $removed;
	}

	private function path(): string {
		return rtrim(\OC::$configDir, '/') . '/' . self::FILE;
	}

	/** null si el archivo existe pero no se puede leer como JSON: en ese caso no se toca. */
	private function read(IOutput $output): ?array {
		if (!is_file($this->path())) {
			return [];
		}
		$mapping = json_decode((string)file_get_contents($this->path()), true);
		if (!is_array($mapping)) {
			$output->warning('ifcviewer: config/' . self::FILE . ' no es un JSON válido; revísalo y ejecuta "occ maintenance:repair".');
			return null;
		}
		return $mapping;
	}

	private function write(array $mapping, IOutput $output): bool {
		$json = json_encode((object)$mapping, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n";
		if (@file_put_contents($this->path(), $json, LOCK_EX) === false) {
			$output->warning('ifcviewer: no se pudo escribir config/' . self::FILE . '; añade las extensiones a mano (ver README).');
			return false;
		}
		return true;
	}
}
