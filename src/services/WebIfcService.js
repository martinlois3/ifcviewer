import { IfcAPI } from 'web-ifc'

let instance = null

export default class WebIfcService {

        constructor() {

                if (instance) {
                        return instance
                }

                this.api = null

                this.initializing = null

                instance = this
        }

        async get() {

                if (this.api) {
                        return this.api
                }

                if (this.initializing) {
                        return this.initializing
                }

                this.initializing = this.create()

                return this.initializing
        }

        async create() {

                const api = new IfcAPI()

                api.SetWasmPath(
                        '/wasm/',
                )

                await api.Init()

                console.log(
                        'Web-IFC inicializado correctamente',
                )

                this.api = api

                return api
        }

        getGeometry(
	        modelID,
	        expressID,
        ) {

	        return this.api.GetGeometry(
		        modelID,
		        expressID,
	        )
        }

        getVertexArray(
                pointer,
                size,
        ) {

                return this.api.GetVertexArray(
                        pointer,
                        size,
                )

        }

        getIndexArray(
                pointer,
                size,
        ) {

                return this.api.GetIndexArray(
                        pointer,
                        size,
                )

        }

        streamAllMeshes(
                modelID,
                callback,
        ) {

                this.api.StreamAllMeshes(
                        modelID,
                        callback,
                )

        }

        dumpAPI() {

                console.log(
                        Object.getOwnPropertyNames(
                                Object.getPrototypeOf(
                                        this.api,
                                ),
                        ),
                )

        }

}
