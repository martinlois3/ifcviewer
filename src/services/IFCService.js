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
		let totalFlatMeshes = 0

                this.webIfc.streamAllMeshes(
                        model.getID(),
                        (mesh) => {
				totalFlatMeshes++

				if (totalFlatMeshes % 100 === 0) {

				        console.log(
				                'FlatMeshes procesados:',
				                totalFlatMeshes,
				        )

				}
                                console.log(
				        'FlatMesh expressID:',
				        mesh.expressID,
				)

				console.log(
				        'Placed geometries count:',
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
				console.log(
				    'Geometry ExpressID:',
				    placedGeometry.geometryExpressID
				)

				console.log(
				    'Transformation:',
				    Array.from(
				        placedGeometry.flatTransformation
				    )
				)
                                console.dir(
                                        placedGeometry,
                                )
                                
                                const geometry = this.webIfc.getGeometry(
                                        model.getID(),
                                        placedGeometry.geometryExpressID,
                                )

				console.log(
				    'Geometry vertex size:',
				    geometry.GetVertexDataSize(),
				)

				console.log(
				    'Geometry index size:',
				    geometry.GetIndexDataSize(),
				)

                                const vertexArray = this.webIfc.getVertexArray(
                                        geometry.GetVertexData(),
                                        geometry.GetVertexDataSize(),
                                )

				console.log(
				    'Vertex count theoretical:',
				    geometry.GetVertexDataSize() / 4,
				)

				console.log(
 				       'VertexArray length:',
				        vertexArray.length,
				)

				console.log(
				        'VertexArray first 48:',
				        Array.from(
				                vertexArray.slice(
				                        0,
				                        48,
				                ),
				        ),
				)

                                const indexArray = this.webIfc.getIndexArray(
                                        geometry.GetIndexData(),
                                        geometry.GetIndexDataSize(),
                                )

				console.log(
				        'IndexArray first 24:',
				        Array.from(
				                indexArray.slice(
				                        0,
				                        24,
				                ),
				        ),
				)

                                const bufferGeometry = this.geometryBuilder.build(
                                        vertexArray,
                                        indexArray,
                                )

				const color = placedGeometry.color

                                const material =
                                        new THREE.MeshStandardMaterial(
                                                {
                                                        color: new THREE.Color(
                                                                color.x,
                                                                color.y,
                                                                color.z,
                                                        ),
                                                        transparent: color.w < 1,
                                                        opacity: color.w,
                                                },
                                        )

                                const threeMesh = new THREE.Mesh(
                                        bufferGeometry,
                                        material,
                                )
                                
                                threeMesh.userData.expressID = mesh.expressID

                                threeMesh.userData.geometryExpressID = placedGeometry.geometryExpressID
                                
                                const expressID =
                                        mesh.expressID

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
                                        .push(
                                                threeMesh,
                                        )

                                console.log(
                                        'IFC metadata',
                                        threeMesh.userData,
                                )
                                const matrix = new THREE.Matrix4()

				matrix.fromArray(
				        placedGeometry.flatTransformation,
				)

				console.log(
				        'IFC Matrix:',
				        matrix.elements,
				)

				console.log(
				        'IFC Translation:',
				        {
				                x: matrix.elements[12],
				                y: matrix.elements[13],
				                z: matrix.elements[14],
				        },
				)

				threeMesh.matrixAutoUpdate = false

				threeMesh.matrix.copy(
				        matrix,
				)

				threeMesh.updateMatrixWorld(
				        true,
				)

				console.log(
 				       'Three matrix:',
				        threeMesh.matrix.elements,
				)

				console.log(
				        'Three matrixWorld:',
				        threeMesh.matrixWorld.elements,
				)
				console.log(
				        'Mesh world position:',
				        threeMesh.position,
				)

				console.log(
				        'Mesh quaternion:',
				        threeMesh.quaternion,
				)

				console.log(
				        'Mesh scale:',
				        threeMesh.scale,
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
				        {
				                minX: worldBox.min.x,
				                minY: worldBox.min.y,
				                minZ: worldBox.min.z,

				                maxX: worldBox.max.x,
				                maxY: worldBox.max.y,
				                maxZ: worldBox.max.z,
				        },
				)

				this.three.addMesh(
				       threeMesh,
				)

				console.log(
				    'Mesh added:',
				    placedGeometry.geometryExpressID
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

		console.log(
		        'TOTAL FLATMESHES:',
		        totalFlatMeshes,
		)

                return model

        }
}
