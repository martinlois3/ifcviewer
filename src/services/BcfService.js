// Exportación a BCF 2.1 (BIM Collaboration Format, buildingSMART): un archivo .bcf (ZIP) con un
// tema (topic) por incidencia: estado, tipo, prioridad, responsable, fecha límite, etiquetas,
// comentarios, punto de vista de cámara, elementos afectados (IfcGuid) y captura.
// Esquemas: https://github.com/buildingSMART/BCF-XML (tag v2.1)
import { zip } from './ZipWriter'
import { bcfValues, statusOf } from './IncidentModel'

const XSI = 'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema"'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function xmlEscape(value) {
	return String(value ?? '')
		.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
		.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

// Hash de 128 bits (cyrb128) para obtener un GUID estable a partir de un id que no lo sea
function hash128(text) {
	let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762
	for (let i = 0; i < text.length; i++) {
		const k = text.charCodeAt(i)
		h1 = h2 ^ Math.imul(h1 ^ k, 597399067)
		h2 = h3 ^ Math.imul(h2 ^ k, 2869860233)
		h3 = h4 ^ Math.imul(h3 ^ k, 951274213)
		h4 = h1 ^ Math.imul(h4 ^ k, 2716044179)
	}
	h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067)
	h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233)
	h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213)
	h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179)
	return [h1, h2, h3, h4].map((n) => (n >>> 0).toString(16).padStart(8, '0')).join('')
}

export function toGuid(id) {
	const text = String(id ?? '')
	if (UUID.test(text)) { return text.toLowerCase() }
	const h = hash128(text)
	return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`
}

const iso = (value) => {
	const date = new Date(value)
	return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString()
}

// Escena (Y arriba, norte = -Z) -> coordenadas IFC (Z arriba, norte = +Y)
const toIfc = ([x, y, z]) => [x, -z, y]

function normalize(v) {
	const length = Math.hypot(v[0], v[1], v[2]) || 1
	return [v[0] / length, v[1] / length, v[2] / length]
}

const point = (name, v, precision = 6) => `<${name}><X>${v[0].toFixed(precision)}</X><Y>${v[1].toFixed(precision)}</Y><Z>${v[2].toFixed(precision)}</Z></${name}>`

// Cámara (posición, objetivo y fov de la escena) -> PerspectiveCamera de BCF
export function cameraXml(camera) {
	if (!camera?.position || !camera?.target) { return '' }
	const position = camera.position
	const direction = normalize([camera.target[0] - position[0], camera.target[1] - position[1], camera.target[2] - position[2]])
	// Vector "arriba": la vertical de la escena proyectada; mirando casi en vertical, el norte
	const dot = direction[1]
	let up = [-direction[0] * dot, 1 - direction[1] * dot, -direction[2] * dot]
	if (Math.hypot(...up) < 1e-4) { up = [0, 0, -1] }
	up = normalize(up)
	const fov = Math.min(60, Math.max(45, camera.fov || 50))
	return `<PerspectiveCamera>${point('CameraViewPoint', toIfc(position))}${point('CameraDirection', toIfc(direction), 8)}${point('CameraUpVector', toIfc(up), 8)}<FieldOfView>${fov}</FieldOfView></PerspectiveCamera>`
}

function viewpointXml(guid, comment) {
	const guids = [...new Set([...(comment.globalIds || []), comment.globalId].filter((g) => typeof g === 'string' && g.length === 22))]
	const selection = guids.length
		? `<Selection>${guids.map((g) => `<Component IfcGuid="${xmlEscape(g)}"><OriginatingSystem>IFC Viewer (Nextcloud)</OriginatingSystem></Component>`).join('')}</Selection>`
		: ''
	return `<?xml version="1.0" encoding="UTF-8"?>\n<VisualizationInfo Guid="${guid}" ${XSI}><Components>${selection}<Visibility DefaultVisibility="true"/></Components>${cameraXml(comment.camera)}</VisualizationInfo>`
}

export async function pngFromDataUrl(dataUrl) {
	if (!dataUrl) { return null }
	if (dataUrl.startsWith('data:image/png')) { return base64ToBytes(dataUrl.split(',')[1]) }
	const image = new Image()
	await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; image.src = dataUrl })
	const canvas = document.createElement('canvas')
	canvas.width = image.naturalWidth
	canvas.height = image.naturalHeight
	canvas.getContext('2d').drawImage(image, 0, 0)
	const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
	return blob ? new Uint8Array(await blob.arrayBuffer()) : null
}

function base64ToBytes(base64) {
	const binary = atob(base64)
	const bytes = new Uint8Array(binary.length)
	for (let i = 0; i < binary.length; i++) { bytes[i] = binary.charCodeAt(i) }
	return bytes
}

function titleOf(comment, fallback) {
	const line = String(comment.text || '').split(/\r?\n/)[0].trim()
	if (!line) { return fallback }
	return line.length > 120 ? `${line.slice(0, 117)}…` : line
}

/**
 * @param {object} opts
 * @param {Array} opts.comments incidencias a exportar
 * @param {object} opts.config configuración efectiva (estados, tipos, prioridades)
 * @param {Array<{name:string, ifcProject?:string}>} opts.files archivos IFC del modelo
 * @param {string} opts.projectName nombre del proyecto en el BCF
 * @param {string} opts.projectId identificador estable (cualquier texto; se convierte en GUID)
 * @param {string} [opts.fileUrl] enlace al modelo en Nextcloud
 * @param {{id:string,email:string}} [opts.me] usuario actual (para usar su correo como autor)
 * @param {string} [opts.fallbackTitle]
 * @returns {Promise<Blob>}
 */
export async function buildBcf({ comments, config, files, projectName, projectId, fileUrl = '', me = null, fallbackTitle = 'Issue' }) {
	const author = (id, name) => {
		if (me && id && id === me.id && me.email) { return me.email }
		return id || name || 'unknown'
	}
	const now = new Date().toISOString()
	const entries = [
		{ name: 'bcf.version', data: `<?xml version="1.0" encoding="UTF-8"?>\n<Version VersionId="2.1" ${XSI}><DetailedVersion>2.1</DetailedVersion></Version>` },
		{ name: 'project.bcfp', data: `<?xml version="1.0" encoding="UTF-8"?>\n<ProjectExtension ${XSI}><Project ProjectId="${toGuid(projectId)}"><Name>${xmlEscape(projectName)}</Name></Project><ExtensionSchema></ExtensionSchema></ProjectExtension>` },
	]
	const header = `<Header>${files.map((f) => `<File${f.ifcProject ? ` IfcProject="${xmlEscape(f.ifcProject)}"` : ''}><Filename>${xmlEscape(f.name)}</Filename><Date>${now}</Date>${fileUrl && files.length === 1 ? `<Reference>${xmlEscape(fileUrl)}</Reference>` : ''}</File>`).join('')}</Header>`

	for (const comment of comments) {
		const topic = toGuid(comment.id)
		const viewpoint = toGuid(`${comment.id}/viewpoint`)
		const values = bcfValues(config, comment)
		const created = comment.created || now
		const parts = []
		if (fileUrl) { parts.push(`<ReferenceLink>${xmlEscape(fileUrl)}</ReferenceLink>`) }
		parts.push(`<Title>${xmlEscape(titleOf(comment, fallbackTitle))}</Title>`)
		if (values.priority) { parts.push(`<Priority>${xmlEscape(values.priority)}</Priority>`) }
		for (const label of comment.labels || []) { parts.push(`<Labels>${xmlEscape(label)}</Labels>`) }
		parts.push(`<CreationDate>${iso(created)}</CreationDate>`)
		parts.push(`<CreationAuthor>${xmlEscape(author(comment.authorId, comment.author))}</CreationAuthor>`)
		if (comment.updated) { parts.push(`<ModifiedDate>${iso(comment.updated)}</ModifiedDate>`) }
		if (comment.dueDate) { parts.push(`<DueDate>${iso(`${comment.dueDate}T00:00:00Z`)}</DueDate>`) }
		if (comment.assignedTo) { parts.push(`<AssignedTo>${xmlEscape(comment.assignedTo)}</AssignedTo>`) }
		if (comment.text) { parts.push(`<Description>${xmlEscape(comment.text)}</Description>`) }

		const replies = (comment.replies || []).map((r) => `<Comment Guid="${toGuid(r.id)}"><Date>${iso(r.created)}</Date><Author>${xmlEscape(author(r.authorId, r.author))}</Author><Comment>${xmlEscape(r.text)}</Comment></Comment>`).join('')
		const png = comment.thumbnail ? await pngFromDataUrl(comment.thumbnail).catch(() => null) : null
		const guidsOf = (c) => [...new Set([...(c.globalIds || []), c.globalId].filter((g) => typeof g === 'string' && g.length === 22))]
		const hasView = !!(comment.camera?.position && comment.camera?.target) || guidsOf(comment).length > 0
		const viewpoints = hasView
			? `<Viewpoints Guid="${viewpoint}"><Viewpoint>${viewpoint}.bcfv</Viewpoint>${png ? `<Snapshot>${viewpoint}.png</Snapshot>` : ''}<Index>0</Index></Viewpoints>`
			: ''
		entries.push({
			name: `${topic}/markup.bcf`,
			data: `<?xml version="1.0" encoding="UTF-8"?>\n<Markup ${XSI}>${header}<Topic Guid="${topic}" TopicType="${xmlEscape(values.type)}" TopicStatus="${xmlEscape(values.status)}">${parts.join('')}</Topic>${replies}${viewpoints}</Markup>`,
		})
		if (hasView) { entries.push({ name: `${topic}/${viewpoint}.bcfv`, data: viewpointXml(viewpoint, comment) }) }
		if (hasView && png) { entries.push({ name: `${topic}/${viewpoint}.png`, data: png }) }
	}
	return zip(entries)
}

export { statusOf }
