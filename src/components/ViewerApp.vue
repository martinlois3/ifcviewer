<template>
    <div ref="viewerContainer" class="ifcviewer-root"></div>
</template>

<script>

import ViewerController from '../ViewerController'

export default {
        name: 'ViewerApp',
	
        data() {
                return {
                        viewer: null,                        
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

                console.log('ViewerApp mounted')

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
.ifcviewer-root {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 24px;
}
</style>
