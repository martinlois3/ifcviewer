import { IfcAPI } from 'web-ifc'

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
	                this.webIfc.dumpAPI()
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

                        try {

                                const geometry = this.webIfc.getGeometry(
                                        model.getID(),
                                        firstID,
                                )

                                console.dir(
                                        geometry,
                                )

                                console.log(
                                        Object.getOwnPropertyNames(
                                                geometry,
                                        ),
                                )

                                console.log(
                                        Object.getPrototypeOf(
                                                geometry,
                                        ),
                                )

                                console.log(
                                        'Geometry ExpressID:',
                                        geometry.expressID,
                                )

                                console.log(
                                        'Geometry data:',
                                        geometry.GetVertexData(),
                                )

                                console.log(
                                        'Geometry index:',
                                        geometry.GetIndexData(),
                                )

                        } catch (error) {

                                console.log(
                                        'La primera entidad no tiene geometría',
                                )

                        }
                }

// TODO: Extract IFC geometry and send meshes to ThreeService

                this.webIfc.streamAllMeshes(
                        model.getID(),
                        (mesh) => {

                                console.log(
                                        'FlatMesh:',
                                        mesh,
                                )

                                console.log(
                                        'Placed geometries:',
                                        mesh.geometries.size(),
                                )

                                for (
                                        let i = 0;
                                        i < mesh.geometries.size();
                                        i++
                                ) {

                                        const placedGeometry = mesh.geometries.get(
                                                i,
                                        )

                                console.dir(
                                        placedGeometry,
                                )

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

                                const bufferGeometry = this.geometryBuilder.build(
                                        vertexArray,
                                        indexArray,
                                )

				const material = new THREE.MeshNormalMaterial()

				const threeMesh = new THREE.Mesh(
				        bufferGeometry,
				        material,
				)

                                const matrix = new THREE.Matrix4()

                                matrix.fromArray(
                                        placedGeometry.flatTransformation,
                                )

                                threeMesh.matrixAutoUpdate = false

                                threeMesh.applyMatrix4(
                                        matrix,
                                )

                                bufferGeometry.computeBoundingBox()

                                console.log(
                                        'BoundingBox local:',
                                        bufferGeometry.boundingBox,
                                )

                                const worldBox = new THREE.Box3()

                                worldBox.setFromObject(
                                        threeMesh,
                                )

                                console.log(
                                        'BoundingBox world:',
                                        worldBox,
                                )

				this.three.addMesh(
				       threeMesh,
				)

                                console.log(
                                        'Vertex count:',
                                        vertexArray.length,
                                )

                                console.log(
                                        'Index count:',
                                        indexArray.length,
                                )

                                console.log(
                                        'THREE.BufferGeometry:',
                                        bufferGeometry,
                                )
				}
                        },
                )

                return model

        }
}
