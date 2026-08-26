<template>
    <div class="ifcviewer-layout">
        <div ref="viewerContainer" class="ifcviewer-root"></div>

        <div v-if="selectedEntity" class="properties-panel">
            <h3>Propiedades IFC</h3>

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

export default {
        name: 'ViewerApp',
	
        data() {
                return {
                        viewer: null,
                        selectedEntity: null,
                }
        },

        props: {
                fileInfo: {
                        type: Object,
                        default: null,
                },
                file: {
                        type: Object,
                        default: null,
                },
                files: {
                        type: Array,
                        default: () => [],
                },
        },

        mounted() {
		
		this.viewer = new ViewerController(
		        this.$refs.viewerContainer,
		)
                this.viewer.onElementSelected = (
                        entity,
                ) => {
                        console.log(
                                'Entidad seleccionada:',
                                entity,
                        )
                        this.selectedEntity = entity
                }

                console.log('ViewerApp mounted')
                
                // Eliminamos los botones nativos de navegación de Nextcloud Viewer
                // para reservar los laterales a los paneles IFC (árbol y propiedades)
                document.querySelector('button.prev')?.remove()
                document.querySelector('button.next')?.remove()

                const p = this.$props

                console.log('active:', p.active)
                console.log('basename:', p.basename)
                console.log('filename:', p.filename)
                console.log('mime:', p.mime)
                console.log('fileid:', p.fileid)

                console.log('source:', p.source)

                console.log('file:')
                console.dir(p.file)

                console.log('fileInfo:')
                console.dir(p.fileInfo)

                console.log('files:')
                console.dir(p.files)

                console.log('fileList:')
                console.dir(p.fileList)

                console.log('==============================')
                console.log('Antes del fetch')

                if (!p.source) {
                        console.error('No hay source')
                        return
                }

                                console.log(
                        'URL:',
                        p.source,
                )

                this.viewer.open(
		      p.source,
		)
                .then((model) => {

                        console.log(
                                'Modelo cargado:',
                                model,
                        )

                        window.ifcModel = model

                        window.ifcModels ??= []

                        window.ifcModels.push(
                                model,
                        )

                        console.log(
                                'MODEL REGISTERED',
                                model.modelID,
                        )
                })
		.catch((error) => {

		        console.error(
		                'Error cargando IFC',
		        )

		        console.error(
		                error,
		        )
		})

                console.log('Después del fetch')
                console.log('==============================')
		this.$emit('update:loaded', true)
        },
}
</script>

<style scoped>

:deep(button.prev),
:deep(button.next) {
	display: none !important;
}

.ifcviewer-layout {
    width: 100%;
    height: 100%;
    display: flex;
}

.ifcviewer-root {
    flex: 1;
    min-width: 0;
    height: 100%;
}

.properties-panel {
    width: 300px;
    padding: 1rem;
    overflow-y: auto;
    background: #1e1e1e;
    color: white;
}
</style>
