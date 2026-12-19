import { IfcAPI, IFCGEOMETRICREPRESENTATIONCONTEXT } from 'web-ifc'

import IFCModel from '../models/IFCModel'

import GeometryBuilder from './GeometryBuilder'

import * as THREE from 'three'

export default class IFCService {

        constructor(
                threeService,
                webIfcService,
        ) {
                this.three = threeService
                this.webIfc = webIfcService
                this.api = null
		this.geometryBuilder = new GeometryBuilder()
                this.materials = new Map()
                this.onProgress = () => {}
        }

        getMaterial(color) {
                const key = [color.x, color.y, color.z, color.w].join(',')
                if (!this.materials.has(key)) {
                        this.materials.set(key, new THREE.MeshStandardMaterial({
                                color: new THREE.Color(color.x, color.y, color.z),
                                transparent: color.w < 1,
                                opacity: color.w,
                        }))
                }
                return this.materials.get(key)
        }

        async open(
                source,
                meta = {},
        ) {

                if (source instanceof ArrayBuffer) {
                        return this.load(
                                source,
                                meta,
                        )
                }
                return this.loadFromUrl(
                        source,
                        meta,
                )
        }

        // Solo descarga (sin procesar); permite ir descargando mientras se procesa otro archivo
        async download(url) {
                const response = await fetch(url, { credentials: 'same-origin' })
                if (!response.ok) { throw new Error(`HTTP ${response.status}`) }
                return response.arrayBuffer()
        }

        async loadFromUrl(
                url,
                meta = {},
        ) {
                const response = await fetch(
                        url,
                )

                if (!response.ok) {
                        throw new Error(
                                `HTTP ${response.status}`,
                        )
                }
                const buffer = await this.readBody(response)
                this.onProgress({ phase: 'process' })
                // Deja que el navegador pinte el aviso antes del trabajo pesado
                await new Promise((resolve) => setTimeout(resolve, 50))
                return this.load(
                        buffer,
                        meta,
                )
        }

        async readBody(response) {
                const total = Number(response.headers.get('Content-Length')) || 0
                if (!response.body || !total) {
                        this.onProgress({ phase: 'download', percent: null })
                        return response.arrayBuffer()
                }
                const reader = response.body.getReader()
                const chunks = []
                let received = 0
                for (;;) {
                        const { done, value } = await reader.read()
                        if (done) { break }
                        chunks.push(value)
                        received += value.length
                        this.onProgress({
                                phase: 'download',
                                percent: Math.min(100, Math.round(received / total * 100)),
                        })
                }
                return new Blob(chunks).arrayBuffer()
        }

        async load(buffer, meta = {}) {
                if (!this.api) {
                        this.api = await this.webIfc.get()
                }

		const data = new Uint8Array(
		        buffer,
		)

                const t0 = performance.now()
                const modelID = this.api.OpenModel(
                        data,
                )

                const model = new IFCModel(
                        this.api,
                        modelID,
                        meta,
                )

                const t1 = performance.now()
                let tGeom = 0
                let nMeshes = 0
                const geometryCache = new Map()

                this.webIfc.streamAllMeshes(
                        model.getID(),
                        (mesh) => {
                                for (
                                        let i = 0;
                                        i < mesh.geometries.size();
                                        i++
                                ) {
                                        const placedGeometry = mesh.geometries.get(
                                                i,
                                        )
                                // Las geometrías repetidas (mismo geometryExpressID) comparten una sola malla: ahorra
                                // memoria y tiempo, y se libera cada geometría de WASM en cuanto se copia.
                                let bufferGeometry = geometryCache.get(placedGeometry.geometryExpressID)
                                if (!bufferGeometry) {
                                        const tg = performance.now()
                                        const geometry = this.webIfc.getGeometry(
                                                model.getID(),
                                                placedGeometry.geometryExpressID,
                                        )

                                        const vertexArray = this.webIfc.getVertexArray(
                                                geometry.GetVertexData(),
                                                geometry.GetVertexDataSize(),
                                        )

                                        const indexArray = this.webIfc.getIndexArray(
                                                geometry.GetIndexData(),
                                                geometry.GetIndexDataSize(),
                                        )

                                        bufferGeometry = this.geometryBuilder.build(
                                                vertexArray,
                                                indexArray,
                                        )
                                        geometryCache.set(placedGeometry.geometryExpressID, bufferGeometry)
                                        geometry.delete?.()
                                        tGeom += performance.now() - tg
                                }
                                nMeshes++

                                const material = this.getMaterial(
                                        placedGeometry.color,
                                )

                                const threeMesh = new THREE.Mesh(
                                        bufferGeometry,
                                        material,
                                )
                                
                                threeMesh.userData.expressID = model.gid(mesh.expressID)
                                threeMesh.userData.modelID = model.modelID
                                threeMesh.userData.geometryExpressID = placedGeometry.geometryExpressID
                                
                                const expressID =
                                        model.gid(mesh.expressID)
                                if (
                                        !this.three.meshesByExpressID.has(
                                                expressID,
                                        )
                                ) {
                                        this.three.meshesByExpressID.set(
                                                expressID,
                                                [],
                                        )
                                }

                                this.three.meshesByExpressID
                                        .get(expressID)
                                        .push(threeMesh,)

                                const matrix = new THREE.Matrix4()

				matrix.fromArray(
				        placedGeometry.flatTransformation,
				)

				threeMesh.matrixAutoUpdate = false

				threeMesh.matrix.copy(
				        matrix,
				)

				threeMesh.updateMatrixWorld(
				        true,
				)

				this.three.addMesh(
				       threeMesh,
				)
				}
                        },
                )
                console.debug('ifcviewer tiempos', meta.name, { abrir: Math.round(t1 - t0), mallas: Math.round(performance.now() - t1), geometrias: Math.round(tGeom), piezas: nMeshes, unicas: geometryCache.size })
                this.three.fitCamera()
                if (!meta.skipNorth) { this.three.setNorth(this.readTrueNorth(modelID)) }
                return model
        }

        // Dirección del norte real (IfcGeometricRepresentationContext.TrueNorth) en el plano XY de IFC.
        // Si el modelo no lo define, el norte es +Y de IFC.
        readTrueNorth(modelID) {
                try {
                        const ids = this.api.GetLineIDsWithType(modelID, IFCGEOMETRICREPRESENTATIONCONTEXT)
                        for (let i = 0; i < ids.size(); i++) {
                                const ctx = this.api.GetLine(modelID, ids.get(i))
                                const ratios = ctx?.TrueNorth?.DirectionRatios
                                if (ratios && ratios.length >= 2) {
                                        const x = Number(ratios[0].value)
                                        const y = Number(ratios[1].value)
                                        if (Number.isFinite(x) && Number.isFinite(y) && Math.hypot(x, y) > 1e-9) {
                                                return [x, y]
                                        }
                                }
                        }
                } catch (error) {
                        console.warn('ifcviewer: no se pudo leer TrueNorth', error)
                }
                return [0, 1]
        }
}
