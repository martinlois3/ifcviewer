import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { modelOf } from '../models/IFCModel'

// Detección de colisiones entre elementos de archivos distintos de una federación.
//  1) Fase ancha: cajas envolventes de cada elemento, ordenadas en X (barrido).
//  2) Fase estrecha: intersección real de triángulos con un BVH (three-mesh-bvh).
// La tolerancia descarta los contactos: dos elementos solo chocan si sus cajas se
// solapan más que la tolerancia en los tres ejes.

const IGNORED_CLASSES = new Set(['IFCSPACE', 'IFCOPENINGELEMENT', 'IFCANNOTATION', 'IFCGRID', 'IFCVIRTUALELEMENT', 'IFCZONE'])

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

function bvhOf(geometry) {
	if (!geometry.boundsTree) {
		geometry.boundsTree = new MeshBVH(geometry, { maxLeafSize: 12 })
	}
	return geometry.boundsTree
}

const _inv = new THREE.Matrix4()
const _rel = new THREE.Matrix4()
const _line = new THREE.Line3()
const _p = new THREE.Vector3()

// Choque real entre dos elementos (listas de mallas). Devuelve null o { box }.
function narrowPhase(meshesA, meshesB) {
	const hit = new THREE.Box3()
	let found = false
	for (const a of meshesA) {
		if (!a.visible || a.userData.ghost) { continue }
		const bvhA = bvhOf(a.geometry)
		_inv.copy(a.matrixWorld).invert()
		for (const b of meshesB) {
			if (!b.visible || b.userData.ghost) { continue }
			// ¿se tocan las cajas de las dos mallas?
			if (!meshBox(a).intersectsBox(meshBox(b))) { continue }
			const bvhB = bvhOf(b.geometry)
			_rel.multiplyMatrices(_inv, b.matrixWorld)
			bvhA.bvhcast(bvhB, _rel, {
				intersectsTriangles(triA, triB) {
					if (triA.intersectsTriangle(triB, _line, true)) {
						found = true
						for (const end of [_line.start, _line.end]) {
							_p.copy(end).applyMatrix4(a.matrixWorld)
							hit.expandByPoint(_p)
						}
					}
					return false // sigue: se recogen todos los puntos del choque
				},
			})
		}
	}
	return found && !hit.isEmpty() ? hit : null
}

function meshBox(mesh) {
	if (!mesh.userData.worldBox) {
		mesh.geometry.computeBoundingBox()
		mesh.userData.worldBox = mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld)
	}
	return mesh.userData.worldBox
}

function elementBox(meshes) {
	const box = new THREE.Box3()
	for (const mesh of meshes) {
		if (mesh.visible && !mesh.userData.ghost) { box.union(meshBox(mesh)) }
	}
	return box
}

export function filesOf(model) {
	return model.members().map((m) => ({ modelID: m.modelID, name: m.name, discipline: m.discipline }))
}

/**
 * @param {object} opts
 * @param {Map<number, THREE.Mesh[]>} opts.meshesByExpressID
 * @param {object} opts.model FederatedModel
 * @param {number} opts.tolerance en unidades de la escena (metros)
 * @param {Array<[number, number]>|null} opts.pairs pares de modelID a comparar; null = todos contra todos
 * @param {(done:number,total:number)=>void} [opts.onProgress]
 * @param {{cancelled:boolean}} [opts.control]
 */
export async function detectClashes({ meshesByExpressID, model, tolerance = 0.005, pairs = null, onProgress, control = {} }) {
	const wanted = pairs ? new Set(pairs.map(([x, y]) => (x < y ? `${x}|${y}` : `${y}|${x}`))) : null
	const t0 = performance.now()
	const items = []
	for (const [gid, meshes] of meshesByExpressID) {
		if (meshes.every((m) => !m.visible || m.userData.ghost)) { continue }
		let cls = ''
		try { cls = String(model.typeName(gid) || '').toUpperCase() } catch { /* sin tipo */ }
		if (IGNORED_CLASSES.has(cls)) { continue }
		const box = elementBox(meshes)
		if (box.isEmpty()) { continue }
		items.push({ gid, file: modelOf(gid), meshes, box })
	}
	items.sort((p, q) => p.box.min.x - q.box.min.x)

	// Fase ancha: barrido en X
	const candidates = []
	for (let i = 0; i < items.length; i++) {
		const a = items[i]
		for (let j = i + 1; j < items.length; j++) {
			const b = items[j]
			if (b.box.min.x > a.box.max.x - tolerance) { break }
			if (a.file === b.file) { continue }
			if (wanted && !wanted.has(a.file < b.file ? `${a.file}|${b.file}` : `${b.file}|${a.file}`)) { continue }
			const ox = Math.min(a.box.max.x, b.box.max.x) - Math.max(a.box.min.x, b.box.min.x)
			const oy = Math.min(a.box.max.y, b.box.max.y) - Math.max(a.box.min.y, b.box.min.y)
			const oz = Math.min(a.box.max.z, b.box.max.z) - Math.max(a.box.min.z, b.box.min.z)
			if (ox <= tolerance || oy <= tolerance || oz <= tolerance) { continue }
			candidates.push([a, b, Math.min(ox, oy, oz)])
		}
	}

	const tBroad = performance.now() - t0
	// Fase estrecha
	const clashes = []
	let last = performance.now()
	for (let k = 0; k < candidates.length; k++) {
		if (control.cancelled) { break }
		const [a, b, overlap] = candidates[k]
		const hit = narrowPhase(a.meshes, b.meshes)
		if (hit) {
			const center = hit.getCenter(new THREE.Vector3())
			clashes.push({
				id: `${a.gid}-${b.gid}`,
				a: a.gid,
				b: b.gid,
				point: center.toArray(),
				overlap,
				extent: hit.getSize(new THREE.Vector3()).length(),
			})
		}
		if (performance.now() - last > 80) {
			onProgress?.(k + 1, candidates.length)
			await tick()
			last = performance.now()
		}
	}
	onProgress?.(candidates.length, candidates.length)
	return { clashes, candidates: candidates.length, elements: items.length, cancelled: !!control.cancelled, timing: { broad: Math.round(tBroad), narrow: Math.round(performance.now() - t0 - tBroad) } }
}

// Datos legibles de un elemento para el listado y el CSV
export function describeElement(model, gid) {
	let line = null
	try { line = model.getLine(gid) } catch { /* sin datos */ }
	return {
		gid,
		localID: line?.localID ?? gid,
		file: model.fileName(gid),
		discipline: model.disciplineOf?.(gid) ?? '',
		globalId: line?.GlobalId?.value ?? '',
		name: line?.Name?.value ?? '',
		type: model.typeName(gid) || '',
	}
}
