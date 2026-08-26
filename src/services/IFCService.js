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

// TODO: Extract IFC geometry and send meshes to ThreeService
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

                                console.log(
                                        'MESH MAP',
                                        mesh.expressID,
                                        placedGeometry.geometryExpressID,
                                )        

                                const threeMesh = new THREE.Mesh(
                                        bufferGeometry,
                                        material,
                                )
                                
                                threeMesh.userData.expressID = mesh.expressID
                                threeMesh.userData.modelID = model.modelID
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

                                const worldBox = new THREE.Box3()

                                worldBox.setFromObject(
                                        threeMesh,
                                )

				this.three.addMesh(
				       threeMesh,
				)
				}
                        },
                )
                return model
        }
}
