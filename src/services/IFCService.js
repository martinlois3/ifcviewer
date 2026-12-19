import { IfcAPI, IFCGEOMETRICREPRESENTATIONCONTEXT, IFCCARTESIANPOINT, IFCSIUNIT, IFCPROJECTEDCRS } from 'web-ifc'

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
                // Aviso antes de visualizar un IFC lejos del origen: async (info) => true (abrir) | false (cancelar)
                this.onFarOrigin = null
                this.originInfos = []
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
                // COORDINATE_TO_ORIGIN evita perder precisión (float32) en modelos lejos del origen; el
                // desplazamiento se deshace en la matriz de cada malla (en doble precisión), de modo que
                // las coordenadas del mundo siguen siendo las del IFC.
                const modelID = this.api.OpenModel(
                        data,
                        { COORDINATE_TO_ORIGIN: true },
                )

                const model = new IFCModel(
                        this.api,
                        modelID,
                        meta,
                )

                await this.checkOrigin(modelID, model, meta)

                const t1 = performance.now()
                let tGeom = 0
                let nMeshes = 0
                const geometryCache = new Map()

                let restore = null
                let coordTries = 0
                this.webIfc.streamAllMeshes(
                        model.getID(),
                        (mesh) => {
                                // La matriz de coordinación la fija web-ifc con la primera geometría y después no cambia:
                                // se consulta solo hasta obtenerla (o unas pocas veces si es la identidad)
                                if (!restore && coordTries < 20) {
                                        coordTries++
                                        const coord = this.api.GetCoordinationMatrix(modelID)
                                        if (!coord.every((v, k) => v === (k % 5 === 0 ? 1 : 0))) {
                                                restore = new THREE.Matrix4().fromArray(coord).invert()
                                        }
                                }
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
				if (restore) { threeMesh.matrix.premultiply(restore) }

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

        // Detecta modelos situados muy lejos del origen (p. ej. coordenadas UTM del catastro)
        inspectOrigin(modelID) {
                const FAR = 100000 // metros
                let scale = 1
                try {
                        const units = this.api.GetLineIDsWithType(modelID, IFCSIUNIT)
                        for (let i = 0; i < units.size(); i++) {
                                const unit = this.api.GetLine(modelID, units.get(i))
                                if (unit?.UnitType?.value === 'LENGTHUNIT') {
                                        scale = { MILLI: 0.001, CENTI: 0.01, DECI: 0.1, KILO: 1000 }[unit.Prefix?.value] ?? 1
                                }
                        }
                } catch { /* unidad por defecto: metros */ }
                const ids = this.api.GetLineIDsWithType(modelID, IFCCARTESIANPOINT)
                const total = ids.size()
                const step = Math.max(1, Math.floor(total / 1500))
                let sampled = 0
                let farCount = 0
                let sx = 0
                let sy = 0
                for (let i = 0; i < total; i += step) {
                        try {
                                const c = this.api.GetLine(modelID, ids.get(i)).Coordinates
                                const x = Number(c[0]?.value) * scale
                                const y = Number(c[1]?.value) * scale
                                sampled++
                                if (Math.max(Math.abs(x), Math.abs(y)) >= FAR) { farCount++; sx += x; sy += y }
                        } catch { /* punto ilegible */ }
                }
                const far = farCount >= Math.max(5, sampled * 0.02)
                let crs = ''
                try {
                        const crsIds = this.api.GetLineIDsWithType(modelID, IFCPROJECTEDCRS)
                        if (crsIds.size() > 0) {
                                const line = this.api.GetLine(modelID, crsIds.get(0))
                                crs = [line.Name?.value, line.Description?.value].filter(Boolean).join(' · ')
                        }
                } catch { /* sin sistema de coordenadas */ }
                return { far, x: far ? sx / farCount : 0, y: far ? sy / farCount : 0, crs }
        }

        // Pregunta al usuario antes de cargar la geometría si el modelo está lejos del origen o no
        // coincide con los ya cargados de la misma federación.
        async checkOrigin(modelID, model, meta) {
                let info
                try { info = this.inspectOrigin(modelID) } catch (error) { console.warn('ifcviewer: no se pudo comprobar el origen', error); return }
                const previous = this.originInfos.at(-1)
                const mismatch = !!previous && (previous.far !== info.far || (info.far && Math.hypot(previous.x - info.x, previous.y - info.y) > 1000))
                this.originInfos.push({ ...info, name: meta.name })
                const ask = this.onFarOrigin && ((info.far && !this.originAccepted) || mismatch)
                if (!ask) { return }
                const ok = await this.onFarOrigin({ ...info, name: meta.name, mismatch, previousName: previous?.name })
                if (!ok) {
                        this.api.CloseModel(modelID)
                        throw Object.assign(new Error('Carga cancelada'), { cancelled: true })
                }
                this.originAccepted = true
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
