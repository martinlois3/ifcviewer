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

	addObject(object) {

		this.scene.add(object)
	}

	addTestCube() {

		const geometry = new THREE.BoxGeometry()

		const material = new THREE.MeshNormalMaterial()

		const cube = new THREE.Mesh(
			geometry,
			material,
		)

		this.addObject(cube)
	}

	removeObject(object) {

		this.scene.remove(object)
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

		this.addTestCube()

		this.animate()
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
