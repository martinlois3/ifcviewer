import ThreeService from './services/ThreeService'

import WebIfcService from './services/WebIfcService'

import IFCService from './services/IFCService'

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

                this.model = await this.ifc.open(
                        url,
                )

                return this.model
        }
}