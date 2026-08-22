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

		console.log(
 		       'ThreeService renderer:',
		        {
		                containerWidth: this.container.clientWidth,
		                containerHeight: this.container.clientHeight,
		                canvasWidth: this.renderer.domElement.width,
		                canvasHeight: this.renderer.domElement.height,
		                cameraAspect: this.camera.aspect,
		        },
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

		console.log(
		        'ThreeService canvas:',
		        {
		                connected: this.renderer.domElement.isConnected,
		                rect: this.renderer.domElement.getBoundingClientRect(),
		                display: getComputedStyle(
		                        this.renderer.domElement,
		                ).display,
		                visibility: getComputedStyle(
		                        this.renderer.domElement,
		                ).visibility,
		                opacity: getComputedStyle(
		                        this.renderer.domElement,
		                ).opacity,
		        },
		)
		this.renderer.domElement.addEventListener(
        'click',
        (event) => this.onClick(event),
		)
	}

	addMesh(mesh) {

		console.log(
 		       'IFC Mesh diagnóstico:',
		        {
		                visible: mesh.visible,
		                position: mesh.position.clone(),
		                scale: mesh.scale.clone(),
		                quaternion: mesh.quaternion.clone(),
		                geometry: mesh.geometry,
		                boundingBox: mesh.geometry.boundingBox,
		                boundingSphere: mesh.geometry.boundingSphere,
		                indexCount: mesh.geometry.index
		                        ? mesh.geometry.index.count
		                        : null,
		                positionCount: mesh.geometry.attributes.position
		                        ? mesh.geometry.attributes.position.count
		                        : null,
		        },
		)

        this.scene.add(
                mesh,
        )

        console.log(
                'ThreeService scene:',
                this.scene,
                'children:',
                this.scene.children.length,
        )

	this.scene.updateMatrixWorld(true)

	const worldBox = new THREE.Box3()
	        .setFromObject(this.scene)

	console.log(
	        'SCENE WORLD BOX:',
	        {
	                minX: worldBox.min.x,
	                minY: worldBox.min.y,
	                minZ: worldBox.min.z,
	                maxX: worldBox.max.x,
	                maxY: worldBox.max.y,
	                maxZ: worldBox.max.z,
	        },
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
		console.log(
		        'Camera fit BEFORE:',
		        {
		                center,
		                size,
		                cameraPosition: this.camera.position.clone(),
		        },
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

		console.log(
		        'Camera fit AFTER:',
		        {
		                centerX: center.x,
		                centerY: center.y,
		                centerZ: center.z,

		                sizeX: size.x,
		                sizeY: size.y,
		                sizeZ: size.z,

		                cameraX: this.camera.position.x,
		                cameraY: this.camera.position.y,
		                cameraZ: this.camera.position.z,
		        },
		)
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

        console.log(
                'Selected IFC element:',
                mesh.userData.expressID,
        )

		console.log(
 		       'Selected mesh UUID:',
        		mesh.uuid,
		)

        console.log(
        	'Selected metadata:',
        	{
            	    expressID:
                	        mesh.userData.expressID,
                	geometryExpressID:
                    	    mesh.userData.geometryExpressID,
        	},
		)

		if (this.onElementSelected) {
	    	    this.onElementSelected(
    	    	        expressID,
        		)
		}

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
