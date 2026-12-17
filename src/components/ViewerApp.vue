<template>
	<div class="ifcviewer-layout" :class="'theme-' + theme">
		<div ref="viewerContainer" class="ifcviewer-root" />

		<template v-if="spatialTree">
			<section class="dropdown dropdown-tree" :class="{ open: treeOpen }">
				<button
					type="button"
					class="dropdown-toggle"
					:aria-expanded="String(treeOpen)"
					@click="toggleTree">
					<span>{{ t('structure') }}</span>
					<span class="chevron" aria-hidden="true" />
				</button>
				<div v-show="treeOpen" class="dropdown-body">
					<SpatialTreeNode
						:node="spatialTree"
						:selected-node="selectedTreeNode"
						@node-selected="onTreeNodeSelected" />
				</div>
			</section>

			<section class="dropdown dropdown-props" :class="{ open: propsOpen }">
				<button
					type="button"
					class="dropdown-toggle"
					:aria-expanded="String(propsOpen)"
					@click="toggleProps">
					<span>{{ t('properties') }}</span>
					<span class="chevron" aria-hidden="true" />
				</button>
				<div v-show="propsOpen" class="dropdown-body">
					<dl v-if="selectedEntity">
						<template v-for="row in propertyRows">
							<dt :key="row.label + '-k'">
								{{ row.label }}
							</dt>
							<dd :key="row.label + '-v'">
								{{ row.value }}
							</dd>
						</template>
					</dl>
					<p v-else class="empty">
						{{ t('selectElement') }}
					</p>
				</div>
			</section>
		</template>

		<button
			type="button"
			class="theme-button"
			:title="t(theme === 'dark' ? 'lightTheme' : 'darkTheme')"
			:aria-label="t(theme === 'dark' ? 'lightTheme' : 'darkTheme')"
			@click="toggleTheme">
			<svg
				v-if="theme === 'dark'"
				viewBox="0 0 24 24"
				width="20"
				height="20"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				aria-hidden="true">
				<circle cx="12" cy="12" r="4" />
				<path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
			</svg>
			<svg
				v-else
				viewBox="0 0 24 24"
				width="20"
				height="20"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linejoin="round"
				aria-hidden="true">
				<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
			</svg>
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
</template>

<script>
import ViewerController from '../ViewerController'
import SpatialTreeNode from './SpatialTreeNode.vue'
import { t } from '../i18n'
import { initialTheme, saveTheme } from '../services/theme'

const compactScreen = () => window.matchMedia('(max-width: 899px), (max-height: 499px)').matches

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
			treeOpen: false,
			propsOpen: false,
			theme: initialTheme(),
			status: t('loading'),
			percent: null,
			failed: false,
		}
	},

	computed: {
		propertyRows() {
			const e = this.selectedEntity
			if (!e) { return [] }
			return [
				{ label: 'ExpressID', value: e.expressID },
				{ label: t('name'), value: e.Name?.value },
				{ label: t('ifcType'), value: window.ifcModel?.api.GetNameFromTypeCode(e.type) || e.type },
				{ label: t('objectType'), value: e.ObjectType?.value },
				{ label: t('tag'), value: e.Tag?.value },
				{ label: 'GlobalId', value: e.GlobalId?.value },
				{ label: t('predefinedType'), value: e.PredefinedType?.value },
				{ label: t('description'), value: e.Description?.value },
			].filter((row) => row.value !== null && row.value !== undefined && row.value !== '')
		},
	},

	mounted() {
		this.viewer = new ViewerController(this.$refs.viewerContainer)
		this.viewer.onElementSelected = (entity) => {
			this.showProperties(entity)
		}
		this.viewer.ifc.onProgress = ({ phase, percent }) => {
			if (phase === 'download') {
				this.percent = percent
				this.status = percent === null ? t('downloading') : `${t('downloading')} ${percent} %`
			} else {
				this.percent = null
				this.status = t('preparing')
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
				this.viewer.three.setTheme(this.theme)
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
		t,

		toggleTree() {
			this.treeOpen = !this.treeOpen
			if (this.treeOpen && compactScreen()) { this.propsOpen = false }
		},

		toggleProps() {
			this.propsOpen = !this.propsOpen
			if (this.propsOpen && compactScreen()) { this.treeOpen = false }
		},

		showProperties(entity) {
			this.selectedEntity = entity
			this.propsOpen = true
			if (compactScreen()) { this.treeOpen = false }
		},

		toggleTheme() {
			this.theme = this.theme === 'dark' ? 'light' : 'dark'
			saveTheme(this.theme)
			this.viewer?.three.setTheme(this.theme)
		},

		fail(error) {
			console.error('Error cargando IFC', error)
			this.failed = true
			this.status = t('loadError')
		},

		onTreeNodeSelected(node) {
			this.selectedTreeNode = node
			this.showProperties(window.ifcModel.getProperties(node.expressID))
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
	/* Acento: el color elegido en Nextcloud */
	--ifc-accent: var(--color-primary-element, #00679e);
	--ifc-accent-text: var(--color-primary-element-text, #fff);
	position: relative;
	width: 100%;
	height: 100%;
	overflow: hidden;
}

.ifcviewer-layout.theme-dark {
	--ifc-text: #f0f0f0;
	--ifc-muted: #b4b4b4;
	--ifc-surface: #252525;
	--ifc-border: #444;
	--ifc-surface: color-mix(in srgb, var(--ifc-accent) 9%, #222);
	--ifc-border: color-mix(in srgb, var(--ifc-accent) 30%, #3c3c3c);
	color-scheme: dark;
	background: #202020;
}

.ifcviewer-layout.theme-light {
	--ifc-text: #1f2328;
	--ifc-muted: #555e68;
	--ifc-surface: #fff;
	--ifc-border: #d5d9de;
	--ifc-surface: color-mix(in srgb, var(--ifc-accent) 5%, #fff);
	--ifc-border: color-mix(in srgb, var(--ifc-accent) 25%, #dcdfe3);
	color-scheme: light;
	background: #eef1f4;
}

.ifcviewer-root {
	position: absolute;
	inset: 0;
	overflow: hidden;
}

.dropdown {
	position: absolute;
	z-index: 2;
	top: 12px;
	box-sizing: border-box;
	display: flex;
	flex-direction: column;
	width: 170px;
	max-height: calc(100% - 24px);
	border: 1px solid var(--ifc-border);
	border-radius: 10px;
	background: var(--ifc-surface);
	color: var(--ifc-text);
	overflow: hidden;
}

.dropdown.open {
	width: 300px;
}

.dropdown-tree { left: 12px; }
.dropdown-props { right: 12px; }

.ifcviewer-layout .dropdown-toggle {
	flex: none;
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	box-sizing: border-box;
	width: 100%;
	min-height: 44px;
	margin: 0;
	padding: 0 14px;
	border: 0;
	border-radius: 0;
	background: transparent;
	color: var(--ifc-text);
	font-weight: 600;
	text-align: left;
	cursor: pointer;
}

.ifcviewer-layout .dropdown.open .dropdown-toggle {
	background: var(--ifc-accent);
	color: var(--ifc-accent-text);
}

.ifcviewer-layout .dropdown-toggle:focus-visible,
.ifcviewer-layout .theme-button:focus-visible {
	outline: 2px solid var(--ifc-accent);
	outline-offset: -4px;
}

.chevron {
	flex: none;
	width: 7px;
	height: 7px;
	border: solid currentColor;
	border-width: 0 2px 2px 0;
	transform: translateY(-2px) rotate(45deg);
	transition: transform .15s;
}

.dropdown.open .chevron {
	transform: translateY(2px) rotate(225deg);
}

.dropdown-body {
	min-height: 0;
	overflow: auto;
	padding: 10px 14px 14px;
}

.ifcviewer-layout .dropdown-body dl {
	display: block;
	margin: 0;
}

.ifcviewer-layout .dropdown-body dt {
	display: block;
	float: none;
	width: auto;
	padding: 0;
	text-align: left;
	font-size: .8em;
	line-height: 1.3;
	color: var(--ifc-muted);
}

.ifcviewer-layout .dropdown-body dd {
	display: block;
	float: none;
	width: auto;
	margin: 0 0 10px;
	padding: 0;
	text-align: left;
	line-height: 1.35;
	overflow-wrap: anywhere;
}

.empty {
	margin: 0;
	color: var(--ifc-muted);
}

.ifcviewer-layout .theme-button {
	position: absolute;
	z-index: 1;
	right: 12px;
	bottom: max(12px, env(safe-area-inset-bottom));
	display: flex;
	align-items: center;
	justify-content: center;
	width: 44px;
	height: 44px;
	min-height: 44px;
	margin: 0;
	padding: 0;
	border: 1px solid var(--ifc-border);
	border-radius: 50%;
	background: var(--ifc-surface);
	color: var(--ifc-text);
	cursor: pointer;
}

.ifcviewer-status {
	position: absolute;
	left: 50%;
	top: 50%;
	transform: translate(-50%, -50%);
	width: min(280px, 80%);
	text-align: center;
	color: var(--ifc-text);
}

.bar {
	margin-top: 10px;
	height: 6px;
	border-radius: 3px;
	background: var(--ifc-border);
	overflow: hidden;
}

.bar-fill {
	height: 100%;
	background: var(--ifc-accent);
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
	.dropdown,
	.dropdown.open {
		width: calc(50% - 16px);
		max-width: 200px;
		overflow: visible;
	}

	.ifcviewer-layout .dropdown-toggle {
		border-radius: 9px;
	}

	.dropdown-body {
		position: absolute;
		top: 52px;
		box-sizing: border-box;
		width: min(340px, calc(100vw - 24px));
		max-height: 50vh;
		border: 1px solid var(--ifc-border);
		border-radius: 10px;
		background: var(--ifc-surface);
	}

	.dropdown-tree .dropdown-body { left: -1px; }
	.dropdown-props .dropdown-body { right: -1px; }
}
</style>
