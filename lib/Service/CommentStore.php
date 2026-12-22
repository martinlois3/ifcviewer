<?php
declare(strict_types=1);

namespace OCA\IfcViewer\Service;

use OCP\DB\Exception;
use OCP\DB\QueryBuilder\IQueryBuilder;
use OCP\Files\File;
use OCP\Files\Folder;
use OCP\Files\IRootFolder;
use OCP\IDBConnection;
use Psr\Log\LoggerInterface;

/**
 * Comentarios de cada modelo en la base de datos, identificados por el id del archivo (se conservan
 * al moverlo o renombrarlo). Quien llama es responsable de comprobar los permisos sobre el modelo.
 */
class CommentStore {

	private const TABLE = 'ifcviewer_comments';

	public function __construct(
		private IDBConnection $db,
		private IRootFolder $rootFolder,
		private LoggerInterface $logger,
	) {
	}

	/**
	 * Documento del modelo y su revisión (0 = todavía no está en la base de datos).
	 * Si solo existe el archivo antiguo, se importa y se borra (va a la papelera).
	 *
	 * @return array{revision: int, data: ?array}
	 */
	public function load(File $model, bool $import = true): array {
		$row = $this->find($model->getId());
		if ($row !== null) {
			return $row;
		}
		[$data, $files] = $this->legacy($model);
		if ($data === null || !$import || !$model->isUpdateable()) {
			return ['revision' => 0, 'data' => $data];
		}
		foreach ($files as $file) {
			if (!$file->isDeletable()) {
				return ['revision' => 0, 'data' => $data];
			}
		}
		if (!$this->save($model->getId(), $data, 0)) {
			// Otra petición lo importó a la vez
			return $this->find($model->getId()) ?? ['revision' => 0, 'data' => $data];
		}
		foreach ($files as $file) {
			try {
				$file->delete();
			} catch (\Throwable $e) {
				$this->logger->warning('No se pudo borrar el archivo de comentarios ya importado', ['app' => 'ifcviewer', 'exception' => $e]);
			}
		}
		return ['revision' => 1, 'data' => $data];
	}

	/** Guarda solo si nadie ha cambiado el documento desde la revisión indicada. */
	public function save(int $fileId, array $data, int $revision): bool {
		$json = json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
		$query = $this->db->getQueryBuilder();
		if ($revision === 0) {
			$query->insert(self::TABLE)->values([
				'file_id' => $query->createNamedParameter($fileId, IQueryBuilder::PARAM_INT),
				'revision' => $query->createNamedParameter(1, IQueryBuilder::PARAM_INT),
				'data' => $query->createNamedParameter($json),
			]);
			try {
				$query->executeStatement();
			} catch (Exception $e) {
				if ($e->getReason() === Exception::REASON_UNIQUE_CONSTRAINT_VIOLATION) {
					return false;
				}
				throw $e;
			}
			return true;
		}
		$query->update(self::TABLE)
			->set('data', $query->createNamedParameter($json))
			->set('revision', $query->createNamedParameter($revision + 1, IQueryBuilder::PARAM_INT))
			->where($query->expr()->eq('file_id', $query->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)))
			->andWhere($query->expr()->eq('revision', $query->createNamedParameter($revision, IQueryBuilder::PARAM_INT)));
		return $query->executeStatement() === 1;
	}

	private function find(int $fileId): ?array {
		$query = $this->db->getQueryBuilder();
		$query->select('revision', 'data')->from(self::TABLE)
			->where($query->expr()->eq('file_id', $query->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)));
		$result = $query->executeQuery();
		$row = $result->fetch();
		$result->closeCursor();
		if ($row === false) {
			return null;
		}
		$data = json_decode((string)$row['data'], true);
		return ['revision' => (int)$row['revision'], 'data' => is_array($data) ? $data : null];
	}

	/**
	 * Archivos antiguos `.NOMBRE.comentarios.json` (y `NOMBRE.comentarios.json` de la 0.9.0).
	 * Se buscan junto al modelo y, si lo comparte otro usuario, en la carpeta de su propietario.
	 *
	 * @return array{0: ?array, 1: File[]}
	 */
	private function legacy(File $model): array {
		$folders = [$model->getParent()];
		$owner = $model->getOwner()?->getUID();
		if ($owner !== null) {
			$original = $this->rootFolder->getUserFolder($owner)->getFirstNodeById($model->getId());
			if ($original !== null) {
				$folders[] = $original->getParent();
			}
		}
		foreach ($folders as $folder) {
			$data = null;
			$files = [];
			foreach (['.' . $model->getName() . '.comentarios.json', $model->getName() . '.comentarios.json'] as $name) {
				$node = $folder instanceof Folder && $folder->nodeExists($name) ? $folder->get($name) : null;
				if (!$node instanceof File) {
					continue;
				}
				$json = json_decode($node->getContent(), true);
				if (!is_array($json)) {
					continue; // ilegible: se deja como está
				}
				$files[] = $node;
				$data = $data === null ? $json : $this->merge($data, $json);
			}
			if ($data !== null) {
				return [$data, $files];
			}
		}
		return [null, []];
	}

	/** Funde dos documentos: por id de comentario gana el modificado más recientemente. */
	private function merge(array $first, array $second): array {
		$byId = [];
		foreach ([...($first['comments'] ?? []), ...($second['comments'] ?? [])] as $comment) {
			$id = (string)($comment['id'] ?? '');
			if (!isset($byId[$id]) || ($comment['updated'] ?? '') > ($byId[$id]['updated'] ?? '')) {
				$byId[$id] = $comment;
			}
		}
		return ['comments' => array_values($byId)] + $first + $second;
	}
}
