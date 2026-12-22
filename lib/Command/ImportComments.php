<?php
declare(strict_types=1);

namespace OCA\IfcViewer\Command;

use OCA\IfcViewer\Service\CommentStore;
use OCP\Files\Config\IUserMountCache;
use OCP\Files\File;
use OCP\Files\IRootFolder;
use OCP\IDBConnection;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;

/** Importa de una vez todos los archivos de comentarios antiguos, sin esperar a abrir cada modelo. */
class ImportComments extends Command {

	public function __construct(
		private IDBConnection $db,
		private IUserMountCache $mountCache,
		private IRootFolder $rootFolder,
		private CommentStore $store,
	) {
		parent::__construct();
	}

	protected function configure(): void {
		$this->setName('ifcviewer:import-comments')
			->setDescription('Moves the old .comentarios.json files into the database (the files go to the trash bin)');
	}

	protected function execute(InputInterface $input, OutputInterface $output): int {
		$query = $this->db->getQueryBuilder();
		$query->select('fileid')->from('filecache')
			->where($query->expr()->like('name', $query->createNamedParameter('%.comentarios.json')));
		$result = $query->executeQuery();
		$ids = array_map(static fn ($row) => (int)$row['fileid'], $result->fetchAll());
		$result->closeCursor();

		$seen = [];
		$imported = 0;
		$pending = 0;
		foreach ($ids as $id) {
			try {
				foreach ($this->mountCache->getMountsForFileId($id) as $mount) {
					$file = $this->rootFolder->getUserFolder($mount->getUser()->getUID())->getFirstNodeById($id);
					if (!$file instanceof File) {
						continue; // papelera o versiones
					}
					$name = substr($file->getName(), 0, -strlen('.comentarios.json'));
					$name = str_starts_with($name, '.') ? substr($name, 1) : $name;
					$folder = $file->getParent();
					$model = $folder->nodeExists($name) ? $folder->get($name) : null;
					if (!$model instanceof File || isset($seen[$model->getId()])) {
						break;
					}
					$seen[$model->getId()] = true;
					$state = $this->store->load($model);
					if ($state['revision'] > 0 && !$folder->nodeExists($file->getName())) {
						$imported++;
						$output->writeln('Imported: ' . $file->getPath());
					} else {
						$pending++;
						$output->writeln('<comment>Left in place: ' . $file->getPath() . '</comment>');
					}
					break;
				}
			} catch (\Throwable $e) {
				$pending++;
				$output->writeln('<error>File ' . $id . ': ' . $e->getMessage() . '</error>');
			}
		}
		$output->writeln("Done. Imported: $imported, left in place: $pending");
		return $pending === 0 ? self::SUCCESS : self::FAILURE;
	}
}
