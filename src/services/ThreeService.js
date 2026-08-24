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
		this.selectedExpressID = null
		this.onElementSelected = null
	}

	init() {

		this.scene = new THREE.Scene()

		this.scene.background = new THREE.Color(0x202020)
		
		const ambientLight =
        new THREE.AmbientLight(
                0xffffff,
                1.0,
        )

		this.scene.add(
		        ambientLight,
		)

		const directionalLight =
		        new THREE.DirectionalLight(
                		0xffffff,
                		1.0,
        		)

		directionalLight.position.set(
		        10,
		        20,
		        10,
		)

		this.scene.add(
		        directionalLight,
		)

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

        this.scene.add(
                mesh,
        )

	this.scene.updateMatrixWorld(true)

	const worldBox = new THREE.Box3()
	        .setFromObject(this.scene)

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

		if (this.controls) {
		        this.controls.update()
		}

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
		        center.y + maxSize * 2,
		        center.z,
		)

		this.camera.lookAt(
		        center,
		)

		if (this.controls) {

		        this.controls.target.copy(
		                center,
		        )

		        this.controls.update()
		}
	}

	onClick(event) {

        const rect = this.renderer.domElement.getBoundingClientRect()

        this.mouse.x =
                ((event.clientX - rect.left) / rect.width) * 2 - 1

        this.mouse.y =
                -((event.clientY - rect.top) / rect.height) * 2 + 1

        this.raycaster.setFromCamera(
                this.mouse,
                this.camera,
        )

        const intersections =
                this.raycaster.intersectObjects(
                        this.scene.children,
                        true,
                )

        if (intersections.length === 0) {
                return
        }

        const mesh = intersections[0].object

		const expressID =
        	mesh.userData.expressID
		
		const modelID =
        	mesh.userData.modelID

		if (
        		expressID ===
        		this.selectedExpressID
		) {
		        return
		}

		const meshes =
        	this.meshesByExpressID.get(
                	expressID,
        	)

		if (this.selectedMesh) {
		        for (
        		        const previousMesh
		                of this.selectedMesh
		        ) {
                		previousMesh.material =
		                        previousMesh.userData.originalMaterial
		        }
		}
		
		this.selectedMesh = meshes

		this.selectedExpressID = expressID

		for (
		        const currentMesh
		        of meshes
		) {

		        currentMesh.userData.originalMaterial =
                		currentMesh.material
        		currentMesh.material =
		                this.highlightMaterial
		}

        const selectedEntity =
        	window.ifcModels[modelID].getLine(
            	    expressID,
	                true,
        	)

		alert(
		[
    		`ExpressID: ${selectedEntity.expressID}`,
    		`Nombre: ${selectedEntity.Name?.value}`,
    		`Descripción: ${selectedEntity.Description?.value}`,
    		`Tipo: ${selectedEntity.ObjectType?.value}`,
		].join('\n')
		)

		if (this.onElementSelected) {
	    	    this.onElementSelected(
    	    	        expressID,
        		)
		}
		window.selectedExpressID = expressID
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
