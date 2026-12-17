<template>
	<div class="ifcviewer-layout">
		<div v-show="treeOpen" class="tree-panel">
			<div class="panel-header">
				<h3>Estructura</h3>
				<button type="button" aria-label="Cerrar estructura" @click="treeOpen = false">✕</button>
			</div>
			<SpatialTreeNode
				v-if="spatialTree"
				:node="spatialTree"
				:selected-node="selectedTreeNode"
				@node-selected="onTreeNodeSelected" />
		</div>

		<div class="ifcviewer-stage">
			<div ref="viewerContainer" class="ifcviewer-root" />
			<button
				v-if="spatialTree && !treeOpen"
				type="button"
				class="tree-button"
				@click="treeOpen = true">
				☰ Estructura
			</button>
			<div v-if="status" class="ifcviewer-status" role="status">
				<p>{{ status }}</p>
				<div v-if="!failed" class="bar">
					<div
						class="bar-fill"
						:class="{ indeterminate: percent === null }"
						:style="percent === null ? {} : { width: percent + '%' }" />
				</div>
			</div>
		</div>

		<div v-if="selectedEntity" class="properties-panel">
			<div class="panel-header">
				<h3>Propiedades IFC</h3>
				<button type="button" aria-label="Cerrar propiedades" @click="selectedEntity = null">✕</button>
			</div>
			<p><strong>ExpressID:</strong> {{ selectedEntity.expressID }}</p>
			<p><strong>Nombre:</strong> {{ selectedEntity.Name?.value }}</p>
			<p><strong>IFC Type:</strong> {{ selectedEntity.type }}</p>
			<p><strong>ObjectType:</strong> {{ selectedEntity.ObjectType?.value }}</p>
			<p><strong>Tag:</strong> {{ selectedEntity.Tag?.value }}</p>
			<p><strong>GlobalId:</strong> {{ selectedEntity.GlobalId?.value }}</p>
			<p><strong>PredefinedType:</strong> {{ selectedEntity.PredefinedType?.value }}</p>
			<p><strong>Descripción:</strong> {{ selectedEntity.Description?.value }}</p>
		</div>
	</div>
</template>

<script>
import ViewerController from '../ViewerController'
import SpatialTreeNode from './SpatialTreeNode.vue'

export default {
	name: 'ViewerApp',
	components: { SpatialTreeNode },

	props: {
		fileInfo: { type: Object, default: null },
		file: { type: Object, default: null },
		files: { type: Array, default: () => [] },
		// Solo lo usa la página pública; dentro de Archivos lo aporta Nextcloud Viewer
		publicSource: { type: String, default: null },
	},

	data() {
		return {
			viewer: null,
			spatialTree: null,
			selectedEntity: null,
			selectedTreeNode: null,
			treeOpen: window.matchMedia('(min-width: 900px) and (min-height: 500px)').matches,
			status: 'Cargando modelo…',
			percent: null,
			failed: false,
		}
	},

	mounted() {
		this.viewer = new ViewerController(this.$refs.viewerContainer)
		this.viewer.onElementSelected = (entity) => {
			this.selectedEntity = entity
		}
		this.viewer.ifc.onProgress = ({ phase, percent }) => {
			if (phase === 'download') {
				this.percent = percent
				this.status = percent === null ? 'Descargando modelo…' : `Descargando modelo… ${percent} %`
			} else {
				this.percent = null
				this.status = 'Preparando el 3D…'
			}
		}

		if (!this.publicSource) {
			// Eliminamos los botones nativos de navegación de Nextcloud Viewer
			// para reservar los laterales a los paneles IFC (árbol y propiedades)
			document.querySelector('button.prev')?.remove()
			document.querySelector('button.next')?.remove()
		}

		const source = this.publicSource || this.$props.source || this.source
		if (!source) {
			this.fail(new Error('No hay source'))
			return
		}

		this.viewer.open(source)
			.then((model) => {
				window.ifcModel = model
				window.ifcModels ??= []
				window.ifcModels[model.modelID] = model
				this.spatialTree = this.viewer.getSpatialTree()
				this.status = null
			})
			.catch((error) => this.fail(error))

		this.$emit('update:loaded', true)
	},

	beforeDestroy() {
		this.viewer?.three.dispose()
	},

	methods: {
		fail(error) {
			console.error('Error cargando IFC', error)
			this.failed = true
			this.status = 'No se ha podido cargar el modelo.'
		},

		onTreeNodeSelected(node) {
			this.selectedTreeNode = node
			this.selectedEntity = window.ifcModel.getProperties(node.expressID)
		},
	},
}
</script>

<style scoped>
:deep(button.prev),
:deep(button.next) {
	display: none !important;
}

.ifcviewer-layout {
	position: relative;
	width: 100%;
	height: 100%;
	display: flex;
}

.ifcviewer-stage {
	position: relative;
	flex: 1;
	min-width: 0;
	height: 100%;
}

.ifcviewer-root {
	position: absolute;
	inset: 0;
	overflow: hidden;
}

.tree-panel,
.properties-panel {
	box-sizing: border-box;
	width: 300px;
	padding: 1rem;
	overflow: auto;
	background: #1e1e1e;
	color: white;
}

.panel-header {
	display: flex;
	align-items: center;
	justify-content: space-between;
}

.panel-header h3 {
	color: white;
	margin: 0 0 .5rem;
}

.panel-header button,
.tree-button {
	min-width: 44px;
	min-height: 44px;
	border: 1px solid #444;
	border-radius: 8px;
	background: #2b2b2b;
	color: white;
	cursor: pointer;
}

.tree-button {
	position: absolute;
	top: 12px;
	left: 12px;
	padding: 0 14px;
}

.ifcviewer-status {
	position: absolute;
	left: 50%;
	top: 50%;
	transform: translate(-50%, -50%);
	width: min(280px, 80%);
	text-align: center;
	color: white;
}

.bar {
	margin-top: 10px;
	height: 6px;
	border-radius: 3px;
	background: #3a3a3a;
	overflow: hidden;
}

.bar-fill {
	height: 100%;
	background: #4a90d9;
	transition: width .2s;
}

.bar-fill.indeterminate {
	width: 40%;
	animation: slide 1.2s ease-in-out infinite alternate;
}

@keyframes slide {
	to { margin-left: 60%; }
}

@media (max-width: 899px), (max-height: 499px) {
	.tree-panel {
		position: absolute;
		z-index: 2;
		top: 0;
		bottom: 0;
		left: 0;
		width: min(300px, 85%);
	}

	.properties-panel {
		position: absolute;
		z-index: 2;
		left: 0;
		right: 0;
		bottom: 0;
		width: auto;
		max-height: 45%;
		border-radius: 12px 12px 0 0;
	}
}
</style>
