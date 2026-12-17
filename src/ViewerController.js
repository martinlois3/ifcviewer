import ThreeService from './services/ThreeService'

import WebIfcService from './services/WebIfcService'

import IFCService from './services/IFCService'

import SpatialTreeService from './services/SpatialTreeService'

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
        // Devuelve la jerarquía espacial ya construida
        getSpatialTree() {
                return this.spatialTreeData
        }
}