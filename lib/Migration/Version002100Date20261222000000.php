<?php
declare(strict_types=1);

namespace OCA\IfcViewer\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/** Los comentarios pasan de un archivo junto al modelo a la base de datos (un documento por archivo). */
class Version002100Date20261222000000 extends SimpleMigrationStep {

	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		$schema = $schemaClosure();
		if ($schema->hasTable('ifcviewer_comments')) {
			return null;
		}
		$table = $schema->createTable('ifcviewer_comments');
		$table->addColumn('id', Types::BIGINT, ['autoincrement' => true, 'notnull' => true]);
		$table->addColumn('file_id', Types::BIGINT, ['notnull' => true]);
		$table->addColumn('revision', Types::INTEGER, ['notnull' => true, 'default' => 1]);
		$table->addColumn('data', Types::TEXT, ['notnull' => true]);
		$table->setPrimaryKey(['id']);
		$table->addUniqueIndex(['file_id'], 'ifcviewer_comments_file');
		return $schema;
	}
}
