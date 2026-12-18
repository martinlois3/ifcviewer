// Comentarios del modelo: se guardan en un archivo JSON junto al IFC (nombre.ifc.comentarios.json)
// mediante WebDAV, con la sesión del usuario de Nextcloud.

const VERSION = 1

function requestToken() {
	return window.OC?.requestToken || document.head?.dataset?.requesttoken || ''
}

export function currentUser() {
	const user = window.OC?.getCurrentUser?.()
	return { id: user?.uid || '', name: user?.displayName || user?.uid || '' }
}

export function newId() {
	return (window.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`)
}

export default class CommentsService {

	constructor(sourceUrl) {
		this.url = `${sourceUrl}.comentarios.json`
		// Todos los registros del archivo, incluidas las lápidas de los borrados (deleted: true)
		this.all = []
	}

	headers(extra = {}) {
		return { requesttoken: requestToken(), 'X-Requested-With': 'XMLHttpRequest', ...extra }
	}

	async fetchAll() {
		const response = await fetch(this.url, { credentials: 'same-origin', headers: this.headers(), cache: 'no-store' })
		if (response.status === 404) { return [] }
		if (!response.ok) { throw httpError(response.status) }
		const data = await response.json()
		return Array.isArray(data?.comments) ? data.comments : []
	}

	// Devuelve los comentarios visibles (vacío si todavía no existe el archivo)
	async load() {
		this.all = await this.fetchAll()
		return this.all.filter((c) => !c.deleted)
	}

	// Guarda la lista. Antes de escribir se vuelve a leer el archivo y se funde con lo que haya,
	// de modo que los comentarios que otra persona añadió a la vez no se pierden.
	async save(next) {
		const now = new Date().toISOString()
		const tombstones = this.all
			.filter((c) => !c.deleted && !next.some((n) => n.id === c.id))
			.map((c) => ({ id: c.id, created: c.created, deleted: true, updated: now }))
		const local = [...next, ...tombstones, ...this.all.filter((c) => c.deleted)]
		const merged = mergeComments(await this.fetchAll(), local)
		const response = await fetch(this.url, {
			method: 'PUT',
			credentials: 'same-origin',
			headers: this.headers({ 'Content-Type': 'application/json' }),
			body: JSON.stringify({ version: VERSION, comments: merged }),
		})
		if (!response.ok) { throw httpError(response.status) }
		this.all = merged
		return merged.filter((c) => !c.deleted)
	}
}

function httpError(status) {
	const error = new Error(`HTTP ${status}`)
	error.status = status
	return error
}

// Funde por id: gana el registro modificado más recientemente
export function mergeComments(remote, local) {
	const byId = new Map(remote.map((c) => [c.id, c]))
	for (const comment of local) {
		const other = byId.get(comment.id)
		if (!other || (comment.updated || '') >= (other.updated || '')) { byId.set(comment.id, comment) }
	}
	return [...byId.values()].sort((a, b) => (a.created || '').localeCompare(b.created || ''))
}
