import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { nextcloudColor } from './theme'

// En tema claro, ningún material puede ser más luminoso que esto (luminancia lineal):
// los blancos, grises claros y amarillos del IFC desaparecerían contra el fondo.
const LIGHT_THEME_MAX_LUMINANCE = 0.2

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
		this.theme = 'dark'
		this.pointerDown = null
		this.modelBox = null
		this.ghostMaterials = new Map()
		this.north = new THREE.Vector3(0, 0, -1)
		this.onFrame = null
		this.tween = null
		this.dimmed = false
	}

	setTheme(theme) {
		this.theme = theme
		if (!this.scene) {return}
		const light = theme === 'light'
		this.scene.background.set(light ? 0xeef1f4 : 0x202020)

		const materials = new Set()
		for (const meshes of this.meshesByExpressID.values()) {
			for (const mesh of meshes) {
				materials.add(mesh.material === this.highlightMaterial
					? mesh.userData.originalMaterial
					: mesh.material)
			}
		}
		for (const material of materials) {
			material.userData.ifcColor ??= material.color.clone()
			const color = material.color.copy(material.userData.ifcColor)
			const luminance = 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b
			if (light && luminance > LIGHT_THEME_MAX_LUMINANCE) {
				color.multiplyScalar(LIGHT_THEME_MAX_LUMINANCE / luminance)
			}
		}

		// Resaltado con el color de Nextcloud, ajustado para que destaque sobre el fondo
		const rgb = nextcloudColor('--color-primary-element') || [0, 103, 158]
		const highlight = new THREE.Color().setRGB(
			rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace,
		)
		const hsl = highlight.getHSL({}, THREE.SRGBColorSpace)
		highlight.setHSL(
			hsl.h,
			hsl.s < 0.08 ? hsl.s : Math.max(hsl.s, 0.85),
			light ? 0.42 : 0.6,
			THREE.SRGBColorSpace,
		)
		this.highlightMaterial.color.copy(highlight)
		this.highlightMaterial.emissive.copy(highlight).multiplyScalar(0.3)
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
		// Si la persona toma el control, se cancela cualquier movimiento automático de cámara
		this.controls.addEventListener('start', () => { this.tween = null })

		this.controls.minDistance = 0.1
		this.controls.maxDistance = 10000

		// Girar o desplazar el modelo acaba en un "click": no debe seleccionar nada
		this.renderer.domElement.addEventListener('pointerdown', (event) => {
			this.pointerDown = { x: event.clientX, y: event.clientY }
		}, true)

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
		this.stepTween()
		if (this.controls) {this.controls.update()}
		this.render()
		if (this.onFrame) {this.onFrame(this.northOnScreen())}
	}

	// Norte real a partir de la dirección IFC (x, y); en la escena Y de IFC es -Z
	setNorth([x, y]) {
		this.north.set(x, 0, -y).normalize()
	}

	// Proyección del norte en pantalla: ángulo (rad, 0 = arriba, positivo = derecha) y
	// longitud relativa (1 = en plano de pantalla, 0 = apunta hacia/desde el observador)
	northOnScreen() {
		this.camera.updateMatrixWorld()
		const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0)
		const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1)
		const x = this.north.dot(right)
		const y = this.north.dot(up)
		const length = Math.hypot(x, y)
		// Con el norte apuntando casi directo al observador el ángulo es ruido: se conserva el último válido
		if (length > 0.02) {this.lastNorthAngle = Math.atan2(x, y)}
		return { angle: this.lastNorthAngle ?? 0, length }
	}

	// --- Movimiento suave de cámara -------------------------------------

	// Mueve la cámara a `target` mirando desde la dirección `dir`, a `dist` de distancia
	flyTo(target, dir, dist, duration = 900) {
		const offset = this.camera.position.clone().sub(this.controls.target)
		const fromDir = offset.clone().normalize()
		const toDir = dir.clone().normalize()
		this.tween = {
			start: performance.now(),
			duration,
			fromTarget: this.controls.target.clone(),
			toTarget: target.clone(),
			fromDir,
			toDir,
			fromDist: offset.length(),
			toDist: dist,
			rotation: new THREE.Quaternion().setFromUnitVectors(fromDir, toDir),
		}
	}

	stepTween() {
		const tw = this.tween
		if (!tw) {return}
		const k = Math.min(1, (performance.now() - tw.start) / tw.duration)
		const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2
		const dir = tw.fromDir.clone().applyQuaternion(new THREE.Quaternion().slerp(tw.rotation, e))
		this.controls.target.lerpVectors(tw.fromTarget, tw.toTarget, e)
		this.camera.position.copy(this.controls.target)
			.addScaledVector(dir, tw.fromDist + (tw.toDist - tw.fromDist) * e)
		if (k >= 1) {this.tween = null}
	}

	// Distancia a la que una caja entra entera en pantalla mirándola desde `dir`
	frameDistance(box, dir) {
		const center = box.getCenter(new THREE.Vector3())
		const back = dir.clone().normalize()
		const worldUp = Math.abs(back.y) > 0.999 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0)
		const right = new THREE.Vector3().crossVectors(worldUp, back).normalize()
		const up = new THREE.Vector3().crossVectors(back, right)
		let halfWidth = 0
		let halfHeight = 0
		let halfDepth = 0
		for (const x of [box.min.x, box.max.x]) {
			for (const y of [box.min.y, box.max.y]) {
				for (const z of [box.min.z, box.max.z]) {
					const v = new THREE.Vector3(x, y, z).sub(center)
					halfWidth = Math.max(halfWidth, Math.abs(v.dot(right)))
					halfHeight = Math.max(halfHeight, Math.abs(v.dot(up)))
					halfDepth = Math.max(halfDepth, Math.abs(v.dot(back)))
				}
			}
		}
		const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
		return (Math.max(halfHeight / tan, halfWidth / (tan * this.camera.aspect)) + halfDepth) * 1.08
	}

	// Vistas predefinidas. Escena con Y arriba; "norte" es -Z.
	setView(name) {
		const views = {
			plan: [0, 1, 0.02],
			front: [0, 0, 1],
			back: [0, 0, -1],
			left: [-1, 0, 0],
			right: [1, 0, 0],
			iso1: [1, 0.8, -1],
			iso2: [-1, 0.8, -1],
			iso3: [-1, 0.8, 1],
			iso4: [1, 0.8, 1],
		}
		if (!this.modelBox || this.modelBox.isEmpty()) {return}
		const dir = name === 'fit'
			? this.camera.position.clone().sub(this.controls.target)
			: new THREE.Vector3(...(views[name] ?? views.plan))
		const dist = this.frameDistance(this.modelBox, dir)
		this.flyTo(this.modelBox.getCenter(new THREE.Vector3()), dir, dist)
	}

	// Acerca la cámara a un elemento, manteniendo el ángulo de vista
	focusExpressID(expressID) {
		const meshes = this.meshesByExpressID.get(expressID)
		if (!meshes) {return}
		this.scene.updateMatrixWorld(true)
		const box = new THREE.Box3()
		for (const mesh of meshes) {box.expandByObject(mesh)}
		if (box.isEmpty()) {return}
		const dir = this.camera.position.clone().sub(this.controls.target)
		const dist = Math.max(this.frameDistance(box, dir) * 1.35, 1.5)
		this.flyTo(box.getCenter(new THREE.Vector3()), dir, dist)
	}

	// --- Atenuado del resto del modelo al seleccionar -------------------

	baseMaterialSet() {
		const set = new Set()
		for (const meshes of this.meshesByExpressID.values()) {
			for (const mesh of meshes) {
				if (mesh.userData.ghost) {continue}
				set.add(mesh.material === this.highlightMaterial ? mesh.userData.originalMaterial : mesh.material)
			}
		}
		return set
	}

	setDimmed(on) {
		if (on === this.dimmed) {return}
		this.dimmed = on
		for (const material of this.baseMaterialSet()) {
			material.userData.baseState ??= {
				transparent: material.transparent,
				opacity: material.opacity,
				depthWrite: material.depthWrite,
			}
			const base = material.userData.baseState
			material.transparent = on ? true : base.transparent
			material.opacity = on ? Math.min(base.opacity, 0.12) : base.opacity
			material.depthWrite = on ? false : base.depthWrite
			material.needsUpdate = true
		}
	}

	// --- Visibilidad ----------------------------------------------------

	ghostMaterialFor(base) {
		let ghost = this.ghostMaterials.get(base)
		if (!ghost) {
			ghost = base.clone()
			ghost.transparent = true
			ghost.opacity = 0.07
			ghost.depthWrite = false
			this.ghostMaterials.set(base, ghost)
		}
		return ghost
	}

	// ¿Se puede ver y seleccionar el elemento? (ni oculto ni atenuado)
	isPickable(expressID) {
		const mesh = this.meshesByExpressID.get(expressID)?.[0]
		return !!mesh && mesh.visible && !mesh.userData.ghost
	}

	// Muestra los elementos para los que `isVisible(id)` es true. El resto se oculta
	// (mode 'hide') o se deja casi transparente (mode 'ghost'). Devuelve true si la
	// selección actual ha quedado fuera y se ha quitado.
	applyVisibility(isVisible, mode = 'hide') {
		const selected = this.selectedExpressID
		if (selected !== null) {this.clearSelection()}
		for (const ghost of this.ghostMaterials.values()) {ghost.dispose()}
		this.ghostMaterials.clear()
		for (const [expressID, meshes] of this.meshesByExpressID) {
			const show = isVisible(expressID)
			for (const mesh of meshes) {
				if (mesh.userData.ghost) {
					mesh.material = mesh.userData.preGhost
					mesh.userData.ghost = false
				}
				if (show) {
					mesh.visible = true
				} else if (mode === 'ghost') {
					mesh.visible = true
					mesh.userData.preGhost = mesh.material
					mesh.userData.ghost = true
					mesh.material = this.ghostMaterialFor(mesh.material)
				} else {
					mesh.visible = false
				}
			}
		}
		if (selected === null) {return false}
		if (isVisible(selected)) {
			this.selectExpressID(selected)
			return false
		}
		return true
	}

	clearSelection() {
		if (this.selectedMesh) {
			for (const previousMesh of this.selectedMesh) {
				previousMesh.material = previousMesh.userData.originalMaterial
			}
		}
		this.selectedMesh = null
		this.selectedExpressID = null
		this.setDimmed(false)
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

		this.modelBox = box.clone()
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
        // El resto del modelo se atenúa para que el elemento destaque
        this.setDimmed(true)
	}

	onClick(event) {
		const down = this.pointerDown
		if (down && Math.hypot(event.clientX - down.x, event.clientY - down.y) > 6) {return}
        const rect = this.renderer.domElement.getBoundingClientRect()
        this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
        this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
        this.raycaster.setFromCamera(this.mouse,this.camera,)
        const intersections = this.raycaster.intersectObjects(this.scene.children, true)
			.filter((hit) => hit.object.visible && !hit.object.userData.ghost)
        if (intersections.length === 0) {
			// Clic en el vacío: se quita la selección
			this.clearSelection()
			if (this.onElementSelected) {this.onElementSelected(null)}
			return
		}

        const mesh = intersections[0].object
		const expressID = mesh.userData.expressID
		
		const modelID = mesh.userData.modelID
		// Se avisa aunque sea el mismo elemento, para poder reabrir Propiedades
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
