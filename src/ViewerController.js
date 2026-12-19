import ThreeService from './services/ThreeService'

import WebIfcService from './services/WebIfcService'

import IFCService from './services/IFCService'

import SpatialTreeService from './services/SpatialTreeService'

import FederatedModel from './models/FederatedModel'

export default class ViewerController {

        constructor(
                container,
        ) {

                this.three = new ThreeService(
                        container,
                )

                this.webIfc = new WebIfcService()

                this.ifc = new IFCService(
                        this.three,
                        this.webIfc,
                )

                // Servicio encargado de construir la jerarquía espacial IFC
                this.spatialTree = null

                // Datos del árbol espacial consumibles por Vue
                this.spatialTreeData = null

                // Callback de selección IFC
                this.onElementSelected = null

                this.three.onElementSelected = (
                        entity,
                ) => {
                        if (
                                this.onElementSelected
                        ) {
                                this.onElementSelected(
                                        entity,
                                )
                        }
                }

                this.started = false
        }

        async open(
                url,
        ) {

                if (!this.started) {

                        this.three.start()

                        this.started = true
                }

                this.model = await this.ifc.open(url,)

                // Construcción de la jerarquía espacial IFC
                this.spatialTree = new SpatialTreeService(this.model)
                this.spatialTreeData = this.spatialTree.build()

                return this.model
        }

        // Federación: varios IFC a la vez. `entries`: [{ url, name, discipline }].
        // `onStep(i, total, entry)` avisa antes de cargar cada archivo.
        async openFederation(entries, name, onStep) {

                if (!this.started) {

                        this.three.start()

                        this.started = true
                }

                const models = []
                const tStart = performance.now()
                // Las descargas van por delante del procesado: mientras se procesa un IFC ya se están
                // descargando los siguientes (hasta 3 por delante, para no acumular demasiada memoria).
                const AHEAD = 3
                const pending = new Map()
                const prefetch = (index) => {
                        if (index >= entries.length || pending.has(index)) { return }
                        const promise = this.ifc.download(entries[index].url)
                        promise.catch(() => {}) // el error se informa cuando le toque su turno
                        pending.set(index, promise)
                }
                for (let i = 0; i < entries.length; i++) {
                        onStep?.(i, entries.length, entries[i])
                        const ti = performance.now()
                        for (let k = 0; k <= AHEAD; k++) { prefetch(i + k) }
                        const meta = { name: entries[i].name, discipline: entries[i].discipline, skipNorth: i > 0 }
                        const buffer = await pending.get(i)
                        pending.delete(i)
                        models.push(await this.ifc.open(buffer, meta))
                        console.debug('ifcviewer tiempos total archivo', entries[i].name, Math.round(performance.now() - ti))
                }
                const tTree = performance.now()

                this.model = new FederatedModel(models, name)

                // Raíz virtual con un nodo de proyecto por archivo
                const children = models.map((member) => {
                        const tree = new SpatialTreeService(member).build()
                        if (tree) { tree.name = `${member.name}` }
                        return tree ?? { expressID: member.gid(0), localID: 0, name: member.name, children: [] }
                })
                this.spatialTreeData = {
                        expressID: -2,
                        virtual: true,
                        name,
                        children,
                }

                console.debug('ifcviewer tiempos arbol', Math.round(performance.now() - tTree), 'archivos', Math.round(tTree - tStart))
                return this.model
        }

        // Devuelve la jerarquía espacial ya construida
        getSpatialTree() {
                return this.spatialTreeData
        }
}