import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

export default class ThreeService {

	constructor(container) {
		this.container = container

		this.scene = null
		this.camera = null
		this.renderer = null
		this.controls = null
		this.raycaster = null
		this.mouse = null

		this.animationId = null

		this.selectedMesh = null
		this.highlightMaterial = null

		this.meshesByExpressID = new Map()
		this.resizeObserver = null
		this.selectedExpressID = null
		this.onElementSelected = null
	}

	init() {
		this.scene = new THREE.Scene()
		this.scene.background = new THREE.Color(0x202020)
		
		const ambientLight = new THREE.AmbientLight(0xffffff,1.0)
		this.scene.add(ambientLight)

		const directionalLight = new THREE.DirectionalLight(0xffffff,1.0)
		directionalLight.position.set(10,20,10)
		this.scene.add(directionalLight)

		this.camera = new THREE.PerspectiveCamera(
			75,
			this.container.clientWidth / this.container.clientHeight,
			0.1,
			1000,
		)

		this.camera.position.z = 5

		this.renderer = new THREE.WebGLRenderer({antialias: true})

		this.renderer.setSize(
			this.container.clientWidth,
			this.container.clientHeight,
		)

		this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
		this.container.appendChild(this.renderer.domElement)

		this.resizeObserver = new ResizeObserver(() => this.resize())
		this.resizeObserver.observe(this.container)

		this.controls = new OrbitControls(
		        this.camera,
		        this.renderer.domElement,
		)

		this.raycaster = new THREE.Raycaster()
		this.mouse = new THREE.Vector2()

		this.controls.enableDamping = true
		this.controls.dampingFactor = 0.05
		
		this.highlightMaterial =
        	new THREE.MeshStandardMaterial(
                	{
                        	color: 0xffff00,
                        	metalness: 0,
                        	roughness: 1,
                	},
        	)

		this.controls.screenSpacePanning = true

		this.controls.minDistance = 0.1
		this.controls.maxDistance = 10000

		this.renderer.domElement.addEventListener(
        'click',
        (event) => this.onClick(event),
		)
	}

	addMesh(mesh) {
		this.scene.add(mesh)
	}

	resize() {
		const width = this.container.clientWidth
		const height = this.container.clientHeight
		if (!width || !height) {return}
		this.camera.aspect = width / height
		this.camera.updateProjectionMatrix()
		this.renderer.setSize(width, height)
	}

	removeMesh(mesh) {
		this.scene.remove(mesh)
	}

	render() {
		this.renderer.render(this.scene,this.camera)
	}

	animate() {
		this.animationId = requestAnimationFrame(() => this.animate())
		if (this.controls) {this.controls.update()}
		this.render()
	}

	start() {
		this.init()
		this.animate()
	}

	// Encuadra el modelo completo en planta, ajustado a la forma de la pantalla.
	// Se llama una sola vez, al terminar de cargar la geometría.
	fitCamera() {
		this.scene.updateMatrixWorld(true)
		const box = new THREE.Box3()
		for (const meshes of this.meshesByExpressID.values()) {
			for (const mesh of meshes) {box.expandByObject(mesh)}
		}
		if (box.isEmpty()) {return}

		const center = box.getCenter(new THREE.Vector3())
		const size = box.getSize(new THREE.Vector3())

		const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
		const fitDepth = (size.z / 2) / tan
		const fitWidth = (size.x / 2) / (tan * this.camera.aspect)
		const distance = Math.max(fitDepth, fitWidth, 1) * 1.12 + size.y / 2

		this.camera.near = Math.max(distance / 10000, 0.01)
		this.camera.far = Math.max(distance * 100, 1000)
		this.camera.updateProjectionMatrix()
		this.camera.position.set(center.x, center.y + distance, center.z)
		this.camera.lookAt(center)
		if (this.controls) {
			this.controls.target.copy(center)
			this.controls.update()
		}
	}

	// Highlights all meshes belonging to an IFC entity
	selectExpressID(expressID) {
        if (expressID === this.selectedExpressID) {return}

        const meshes = this.meshesByExpressID.get(expressID)

        if (!meshes) {return}

        if (this.selectedMesh) {
            for (const previousMesh of this.selectedMesh) {
                previousMesh.material = previousMesh.userData.originalMaterial
            }
        }

        this.selectedMesh = meshes
        this.selectedExpressID = expressID

        for (const currentMesh of meshes) {
            currentMesh.userData.originalMaterial = currentMesh.material
            currentMesh.material = this.highlightMaterial
        }
	}

	onClick(event) {
        const rect = this.renderer.domElement.getBoundingClientRect()
        this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
        this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
        this.raycaster.setFromCamera(this.mouse,this.camera,)
        const intersections =this.raycaster.intersectObjects(this.scene.children, true)
        if (intersections.length === 0) {return}

        const mesh = intersections[0].object
		const expressID = mesh.userData.expressID
		
		const modelID = mesh.userData.modelID
		if (expressID === this.selectedExpressID) {return}

		this.selectExpressID(expressID)
		
		const selectedEntity = window.ifcModels[modelID].getLine(expressID, true)
		if (this.onElementSelected) {this.onElementSelected(selectedEntity)}

		window.selectedExpressID = expressID
		window.selectedEntity = selectedEntity
	}

	dispose() {
		if (this.animationId) {cancelAnimationFrame(this.animationId)}
		if (this.resizeObserver) {this.resizeObserver.disconnect()}
		if (this.controls) {this.controls.dispose()}
		if (this.renderer) {this.renderer.dispose()}
	}
}
