import * as THREE from 'three'

export default class ThreeService {

	constructor(container) {

		this.container = container

		this.scene = null
		this.camera = null
		this.renderer = null

		this.animationId = null
	}

	init() {

		this.scene = new THREE.Scene()

		this.scene.background = new THREE.Color(0x202020)

		this.camera = new THREE.PerspectiveCamera(
			75,
			this.container.clientWidth / this.container.clientHeight,
			0.1,
			1000,
		)

		this.camera.position.z = 5

		this.renderer = new THREE.WebGLRenderer({
			antialias: true,
		})

		this.renderer.setSize(
			this.container.clientWidth,
			this.container.clientHeight,
		)

		this.container.appendChild(
			this.renderer.domElement,
		)

	}

	addMesh(mesh) {

		this.scene.add(
			mesh,
		)

		this.fitCamera()
	}

	removeMesh(mesh) {

		this.scene.remove(mesh)
	}

	render() {

		this.renderer.render(
			this.scene,
			this.camera,
		)
	}

	animate() {

		this.animationId = requestAnimationFrame(
			() => this.animate(),
		)

		this.render()
	}

	start() {
		this.init()
		this.animate()
	}

	fitCamera() {

		const box = new THREE.Box3().setFromObject(
			this.scene,
		)

		if (box.isEmpty()) {
			return
		}

		const center = new THREE.Vector3()
		const size = new THREE.Vector3()

		box.getCenter(
			center,
		)

		box.getSize(
			size,
		)

		const maxSize = Math.max(
			size.x,
			size.y,
			size.z,
		)

		this.camera.position.set(
			center.x,
			center.y,
			center.z + maxSize * 2,
		)

		this.camera.lookAt(
			center,
		)
	}

	dispose() {

		if (this.animationId) {
			cancelAnimationFrame(
				this.animationId,
			)
		}

		if (this.renderer) {
			this.renderer.dispose()
		}
	}
}
