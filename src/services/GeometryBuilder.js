import * as THREE from 'three'

export default class GeometryBuilder {

	build(
		vertexArray,
		indexArray,
	) {

		const geometry = new THREE.BufferGeometry()

		const positions = new Float32Array(
			vertexArray.length / 2,
		)

		for (
			let source = 0, target = 0;
			source < vertexArray.length;
			source += 6, target += 3
		) {

			positions[target] = vertexArray[source]
			positions[target + 1] = vertexArray[source + 1]
			positions[target + 2] = vertexArray[source + 2]

		}

		geometry.setAttribute(
			'position',
			new THREE.BufferAttribute(
				positions,
				3,
			),
		)

		geometry.setIndex(
			new THREE.BufferAttribute(
				Uint32Array.from(indexArray),
				1,
			),
		)

		geometry.computeVertexNormals()

		return geometry

	}

}
