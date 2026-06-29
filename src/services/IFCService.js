import { IfcAPI } from 'web-ifc'

import IFCModel from '../models/IFCModel'

export default class IFCService {

        constructor(
                threeService,
                webIfcService,
        ) {

                this.three = threeService

                this.webIfc = webIfcService

                this.api = null
        }

        async open(
                source,
        ) {

                if (source instanceof ArrayBuffer) {

                        return this.load(
                                source,
                        )
                }

                return this.loadFromUrl(
                        source,
                )
        }

        async loadFromUrl(
                url,
        ) {

                const response = await fetch(
                        url,
                )

                if (!response.ok) {

                        throw new Error(
                                `HTTP ${response.status}`,
                        )
                }

                const blob = await response.blob()

                const buffer = await blob.arrayBuffer()

                return this.load(
                        buffer,
                )
        }

        async load(buffer) {

                if (!this.api) {

                        this.api = await this.webIfc.get()
                }

                console.log('IFCService.load()')

		const data = new Uint8Array(
		        buffer,
		)

                const modelID = this.api.OpenModel(
                        data,
                )

                const model = new IFCModel(
                        this.api,
                        modelID,
                )

                console.log(
                        'Model ID:',
                        model.getID(),
                )

                const lines = model.getAllLines()

                console.log(
                        'Número total de entidades:',
                        lines.size(),
                )

                if (lines.size() > 0) {

                        const firstID = lines.get(
                                0,
                        )

                        console.log(
                                'Primer ExpressID:',
                                firstID,
                        )

                        const entity = model.getLine(
                                firstID,
                        )

                        console.log(
                                'Primera entidad:',
                                entity,
                        )
                        
                        const geometry = this.webIfc.getGeometry(
                                model.getID(),
                                firstID,
                        )

                        console.log(
                                'Primera geometría:',
                                geometry,
                        )
                }

// TODO: Extract IFC geometry and send meshes to ThreeService

                return model

        }
}
