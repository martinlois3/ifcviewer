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
		this.measureMode = false
		this.measureGroup = null
		this.measurePendingPoint = null
		this.measurePendingMarker = null
		this.measurements = []
		this.labelLayer = null
		this.onMeasurementsChanged = null
		this.clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)
	}

	setTheme(theme) {
		this.theme = theme
		if (!this.scene) {return}
		const light = theme === 'light'
		this.scene.background.set(light ? 0xeef1f4 : 0x202020)

		const materials = new Set()
		for (const meshes of this.meshesByExpressID.values()) {
			for (const mesh of meshes) {
				materials.add((mesh.material === this.highlightMaterial || mesh.material.userData.noDim)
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

		// Mediciones (líneas y marcadores) y capa HTML para sus etiquetas
		this.measureGroup = new THREE.Group()
		this.scene.add(this.measureGroup)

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
		this.labelLayer = document.createElement('div')
		this.labelLayer.className = 'ifc-measure-layer'
		this.container.appendChild(this.labelLayer)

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
		this.invalidate(3000)
		this.scene.add(mesh)
	}

	resize() {
		const width = this.container.clientWidth
		const height = this.container.clientHeight
		if (!width || !height) {return}
		this.camera.aspect = width / height
		this.camera.updateProjectionMatrix()
		this.renderer.setSize(width, height)
		this.invalidate()
	}

	removeMesh(mesh) {
		this.scene.remove(mesh)
	}

	render() {
		this.renderer.render(this.scene,this.camera)
	}

	// Pide que se dibuje durante los próximos `ms` milisegundos (por defecto, algo más de un segundo)
	invalidate(ms = 1500) {
		this._renderUntil = Math.max(this._renderUntil ?? 0, performance.now() + ms)
	}

	// Un visor oculto (Nextcloud Viewer monta también los de los archivos vecinos) no debe dibujar
	isActiveView() {
		const now = performance.now()
		if (now - (this._activeCheckedAt ?? -1e9) > 250) {
			this._activeCheckedAt = now
			const canvas = this.renderer?.domElement
			this._active = !!canvas && canvas.isConnected && !canvas.closest('[inert]') && canvas.getClientRects().length > 0
		}
		return this._active !== false
	}

	animate() {
		this.animationId = requestAnimationFrame(() => this.animate())
		if (!this.isActiveView()) { return }
		const moving = !!this.tween
		this.stepTween()
		if (this.controls) {this.controls.update()}
		const now = performance.now()
		// Solo se dibuja si ha habido actividad reciente (entrada del usuario, animación, carga...);
		// en reposo se refresca a ~2 fps por si algún cambio asíncrono no avisó
		if (moving || now < (this._renderUntil ?? 0) || now - (this._lastRender ?? 0) > 500) {
			this._lastRender = now
			this.render()
			if (this.onFrame) {this.onFrame(this.northOnScreen())}
			this.updateMeasureLabels()
			this.updatePins()
		}
	}

	attachActivityListeners() {
		if (this._activityHandler) { return }
		this._activityHandler = () => this.invalidate()
		for (const name of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown', 'keyup', 'click', 'input', 'change', 'touchstart', 'touchmove']) {
			document.addEventListener(name, this._activityHandler, { capture: true, passive: true })
		}
		this.controls?.addEventListener('change', this._activityHandler)
	}

	detachActivityListeners() {
		if (!this._activityHandler) { return }
		for (const name of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown', 'keyup', 'click', 'input', 'change', 'touchstart', 'touchmove']) {
			document.removeEventListener(name, this._activityHandler, { capture: true })
		}
		this._activityHandler = null
	}

	// --- Medición ---------------------------------------------------------

	setMeasureMode(on) {
		this.measureMode = on
		this.renderer.domElement.style.cursor = on ? 'crosshair' : ''
		if (!on) {this.cancelPendingMeasure()}
	}

	// Punto de la medición: el vértice más cercano de la cara tocada si está a poca distancia
	// (para medir entre esquinas con precisión) o, si no, el punto exacto del clic.
	snapPoint(hit) {
		const point = hit.point.clone()
		const position = hit.object.geometry?.attributes?.position
		if (!hit.face || !position) {return point}
		let best = null
		let bestDistance = Infinity
		for (const index of [hit.face.a, hit.face.b, hit.face.c]) {
			const vertex = new THREE.Vector3().fromBufferAttribute(position, index).applyMatrix4(hit.object.matrixWorld)
			const distance = vertex.distanceTo(point)
			if (distance < bestDistance) {
				bestDistance = distance
				best = vertex
			}
		}
		const tolerance = Math.max(0.02, this.camera.position.distanceTo(point) * 0.02)
		return best && bestDistance <= tolerance ? best : point
	}

	makeMarkers(points) {
		const geometry = new THREE.BufferGeometry().setFromPoints(points)
		const material = new THREE.PointsMaterial({ color: 0xff6d00, size: 9, sizeAttenuation: false, depthTest: false })
		const markers = new THREE.Points(geometry, material)
		markers.renderOrder = 1000
		markers.userData.measure = true
		return markers
	}

	addMeasurePoint(hit) {
		const point = this.snapPoint(hit)
		if (!this.measurePendingPoint) {
			this.measurePendingPoint = point
			this.measurePendingMarker = this.makeMarkers([point])
			this.measureGroup.add(this.measurePendingMarker)
			this.notifyMeasurements()
			return
		}
		const a = this.measurePendingPoint
		this.cancelPendingMeasure()

		const group = new THREE.Group()
		const line = new THREE.Line(
			new THREE.BufferGeometry().setFromPoints([a, point]),
			new THREE.LineBasicMaterial({ color: 0xff6d00, depthTest: false }),
		)
		line.renderOrder = 999
		line.userData.measure = true
		group.add(line, this.makeMarkers([a, point]))
		this.measureGroup.add(group)

		// Ejes de IFC: X = X de la escena, Y = -Z de la escena, Z (altura) = Y de la escena
		const delta = point.clone().sub(a)
		const label = document.createElement('div')
		label.className = 'ifc-measure-label'
		const format = (value) => value.toLocaleString(document.documentElement.lang || undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
		const main = document.createElement('strong')
		main.textContent = `${format(delta.length())} m`
		const detail = document.createElement('span')
		detail.textContent = `↔ ${format(Math.hypot(delta.x, delta.z))} · ↕ ${format(Math.abs(delta.y))}`
		label.append(main, detail)
		this.labelLayer.appendChild(label)

		this.measurements.push({ group, label, middle: a.clone().add(point).multiplyScalar(0.5) })
		this.notifyMeasurements()
	}

	cancelPendingMeasure() {
		if (this.measurePendingMarker) {
			this.measureGroup.remove(this.measurePendingMarker)
			this.measurePendingMarker.geometry.dispose()
			this.measurePendingMarker.material.dispose()
		}
		this.measurePendingMarker = null
		this.measurePendingPoint = null
		this.notifyMeasurements()
	}

	disposeMeasurement(measurement) {
		this.measureGroup.remove(measurement.group)
		measurement.group.traverse((object) => {
			object.geometry?.dispose()
			object.material?.dispose()
		})
		measurement.label.remove()
	}

	undoMeasurement() {
		if (this.measurePendingPoint) {
			this.cancelPendingMeasure()
			return
		}
		const last = this.measurements.pop()
		if (last) {this.disposeMeasurement(last)}
		this.notifyMeasurements()
	}

	clearMeasurements() {
		this.cancelPendingMeasure()
		for (const measurement of this.measurements) {this.disposeMeasurement(measurement)}
		this.measurements = []
		this.notifyMeasurements()
	}

	notifyMeasurements() {
		if (this.onMeasurementsChanged) {
			this.onMeasurementsChanged({ count: this.measurements.length, pending: !!this.measurePendingPoint })
		}
	}

	updateMeasureLabels() {
		if (this.measurements.length === 0) {return}
		const width = this.container.clientWidth
		const height = this.container.clientHeight
		const projected = new THREE.Vector3()
		for (const { label, middle } of this.measurements) {
			projected.copy(middle).project(this.camera)
			const visible = projected.z > -1 && projected.z < 1
			label.style.display = visible ? '' : 'none'
			if (visible) {
				label.style.transform = `translate(${((projected.x + 1) / 2 * width).toFixed(1)}px, ${((1 - projected.y) / 2 * height).toFixed(1)}px) translate(-50%, -120%)`
			}
		}
	}

	// --- Comentarios: chinchetas, cámara y miniatura ------------------------

	setCommentMode(on) {
		this.commentMode = on
		this.renderer.domElement.style.cursor = on ? 'crosshair' : ''
		// Al colocar un comentario las chinchetas no deben tapar el clic
		this.pinLayer?.classList.toggle('placing', on)
	}

	// list: [{ id, point:[x,y,z], resolved }]; activeId resalta una chincheta.
	// `kind` separa los juegos de chinchetas (comentarios, colisiones) para que no se pisen.
	setPins(list, activeId = null, onPinClick = null, kind = 'comment') {
		if (!this.pinLayer) {
			this.pinLayer = document.createElement('div')
			this.pinLayer.className = 'ifc-pin-layer' + (this.commentMode ? ' placing' : '')
			if (this.pinsVisible === false) { this.pinLayer.style.display = 'none' }
			this.container.appendChild(this.pinLayer)
		}
		this.pinSets ??= {}
		for (const old of this.pinSets[kind] ?? []) { old.element.remove() }
		this.pinSets[kind] = list.filter((item) => Array.isArray(item.point)).map((item, index) => {
			const button = document.createElement('button')
			button.type = 'button'
			button.className = 'ifc-pin' + (kind === 'clash' ? ' clash' : '') + (item.resolved ? ' resolved' : '') + (item.id === activeId ? ' active' : '')
			button.textContent = String(item.label ?? index + 1)
			button.addEventListener('click', (event) => {
				event.stopPropagation()
				if (onPinClick) { onPinClick(item.id) }
			})
			this.pinLayer.appendChild(button)
			return { element: button, point: new THREE.Vector3(...item.point) }
		})
	}

	// Muestra u oculta todas las chinchetas (comentarios y colisiones)
	setPinsVisible(visible) {
		this.pinsVisible = visible
		if (this.pinLayer) { this.pinLayer.style.display = visible ? '' : 'none' }
	}

	updatePins() {
		if (!this.pinSets) {return}
		const width = this.container.clientWidth
		const height = this.container.clientHeight
		const projected = new THREE.Vector3()
		for (const pins of Object.values(this.pinSets)) {
			for (const { element, point } of pins) {
				projected.copy(point).project(this.camera)
				const visible = projected.z > -1 && projected.z < 1
				element.style.display = visible ? '' : 'none'
				if (visible) {
					element.style.transform = `translate(${((projected.x + 1) / 2 * width).toFixed(1)}px, ${((1 - projected.y) / 2 * height).toFixed(1)}px) translate(-50%, -100%)`
				}
			}
		}
	}

	// Resalta dos elementos a la vez (una colisión): relleno de distinto color ,
	// y acerca la cámara al punto de contacto. El resto del modelo queda atenuado.
	showClash(idA, idB, point, size = 0) {
		this.clearSelection()
		const sides = [
			{ id: idA, fill: 0xff6d00 },
			{ id: idB, fill: 0x00acc1 },
		]
		const meshes = []
		this.clashMaterials ??= []
		for (const side of sides) {
			const fill = this.highlightMaterial.clone()
			fill.color.set(side.fill)
			fill.emissive.set(side.fill).multiplyScalar(0.3)
			fill.userData = { noDim: true }
			this.clashMaterials.push(fill)
			for (const mesh of this.meshesByExpressID.get(side.id) ?? []) {
				mesh.userData.originalMaterial = mesh.material
				mesh.material = fill
				meshes.push(mesh)
			}
		}
		this.selectedMesh = meshes
		this.selectedExpressID = idA
		this.setDimmed(true)
		const center = new THREE.Vector3(...point)
		const half = Math.max(size * 2, 0.8)
		const box = new THREE.Box3(center.clone().subScalar(half), center.clone().addScalar(half))
		const dir = this.camera.position.clone().sub(this.controls.target)
		this.flyTo(center, dir, Math.max(this.frameDistance(box, dir), 1.2))
	}

	clearClashHighlight() {
		for (const material of this.clashMaterials ?? []) { material.dispose() }
		this.clashMaterials = null
	}

	getCameraState() {
		return {
			position: this.camera.position.toArray(),
			target: this.controls.target.toArray(),
			fov: this.camera.fov,
		}
	}

	setCameraState(state, duration = 900) {
		const target = new THREE.Vector3(...state.target)
		const offset = new THREE.Vector3(...state.position).sub(target)
		if (offset.lengthSq() === 0) {return}
		this.flyTo(target, offset, offset.length(), duration)
	}

	// Miniatura JPEG (data URL) de lo que se ve ahora mismo
	captureThumbnail(maxWidth = 360) {
		this.render()
		const source = this.renderer.domElement
		const scale = Math.min(1, maxWidth / source.width)
		const canvas = document.createElement('canvas')
		canvas.width = Math.max(1, Math.round(source.width * scale))
		canvas.height = Math.max(1, Math.round(source.height * scale))
		canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height)
		return canvas.toDataURL('image/jpeg', 0.72)
	}

	// --- Plano de corte -----------------------------------------------------

	// Rango del modelo en cada eje: 'x' (X de IFC), 'y' (norte-sur, Y de IFC) y 'z' (altura, Z de IFC)
	getSectionRange(axis) {
		if (!this.modelBox) {return [0, 1]}
		const { min, max } = this.modelBox
		if (axis === 'z') {return [min.y, max.y]}
		if (axis === 'y') {return [-max.z, -min.z]}
		return [min.x, max.x]
	}

	// offset: coordenada IFC del plano en ese eje. Por defecto se ve lo que queda por debajo (o a la
	// izquierda / al sur); `flip` invierte el lado.
	setSection({ enabled, axis, offset, flip }) {
		const normal = axis === 'z' ? new THREE.Vector3(0, 1, 0)
			: axis === 'y' ? new THREE.Vector3(0, 0, -1)
				: new THREE.Vector3(1, 0, 0)
		// `normal` apunta hacia los valores crecientes del eje IFC, así que normal·punto = coordenada IFC.
		// Three recorta lo que queda a distancia negativa del plano.
		if (flip) {
			this.clipPlane.set(normal, -offset)
		} else {
			this.clipPlane.set(normal.clone().negate(), offset)
		}
		this.renderer.clippingPlanes = enabled ? [this.clipPlane] : []
	}

	isClipped(point) {
		return this.renderer.clippingPlanes.length > 0 && this.clipPlane.distanceToPoint(point) < 0
	}

	// Norte real a partir de la dirección IFC (x, y); en la escena Y de IFC es -Z
	setNorth([x, y]) {
		this.north.set(x, 0, -y).normalize()
	}

	// Gira la cámara alrededor del objetivo (misma altura y distancia) hasta que el norte quede arriba en pantalla
	alignNorth() {
		const offset = this.camera.position.clone().sub(this.controls.target)
		const dist = offset.length()
		if (dist === 0) { return }
		const horizontal = Math.max(Math.hypot(offset.x, offset.z), dist * 0.02)
		const dir = new THREE.Vector3(-this.north.x * horizontal, offset.y, -this.north.z * horizontal)
		this.flyTo(this.controls.target.clone(), dir, dist, 600)
		this.invalidate?.(900)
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
				set.add((mesh.material === this.highlightMaterial || mesh.material.userData.noDim) ? mesh.userData.originalMaterial : mesh.material)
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
		this.clearClashHighlight()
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
		this.attachActivityListeners()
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
        this.clearClashHighlight()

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
			.filter((hit) => hit.object.visible && !hit.object.userData.ghost && !hit.object.userData.measure
				&& !this.isClipped(hit.point))

		if (this.commentMode) {
			// Con "añadir comentario" activo el clic fija el punto del comentario
			if (intersections.length > 0 && this.onCommentPlace) {
				const hit = intersections[0]
				this.onCommentPlace({ point: hit.point.toArray(), expressID: hit.object.userData.expressID })
			}
			return
		}

		if (this.measureMode) {
			// Con la regla activa los clics miden, no seleccionan
			if (intersections.length > 0) {this.addMeasurePoint(intersections[0])}
			return
		}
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
		this.detachActivityListeners()
		if (this.animationId) {cancelAnimationFrame(this.animationId)}
		if (this.resizeObserver) {this.resizeObserver.disconnect()}
		if (this.controls) {this.controls.dispose()}
		this.clearMeasurements()
		this.labelLayer?.remove()
		this.pinLayer?.remove()
		if (this.renderer) {this.renderer.dispose()}
	}
}
