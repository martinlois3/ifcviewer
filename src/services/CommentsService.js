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
		this.etag = null
	}

	headers(extra = {}) {
		return { requesttoken: requestToken(), 'X-Requested-With': 'XMLHttpRequest', ...extra }
	}

	// Devuelve la lista de comentarios (vacía si todavía no existe el archivo)
	async load() {
		const response = await fetch(this.url, { credentials: 'same-origin', headers: this.headers(), cache: 'no-store' })
		if (response.status === 404) {
			this.etag = null
			return []
		}
		if (!response.ok) { throw new Error(`HTTP ${response.status}`) }
		this.etag = response.headers.get('ETag')
		const data = await response.json()
		return Array.isArray(data?.comments) ? data.comments : []
	}

	async put(comments) {
		const headers = this.headers({ 'Content-Type': 'application/json' })
		// Si alguien más lo ha modificado desde que lo leímos, el servidor responde 412
		if (this.etag) { headers['If-Match'] = this.etag } else { headers['If-None-Match'] = '*' }
		return fetch(this.url, {
			method: 'PUT',
			credentials: 'same-origin',
			headers,
			body: JSON.stringify({ version: VERSION, comments }),
		})
	}

	// Guarda la lista. Si hubo un cambio simultáneo, se funde con lo remoto (gana el más reciente por id).
	async save(comments) {
		let response = await this.put(comments)
		if (response.status === 412) {
			const remote = await this.load()
			comments = mergeComments(remote, comments)
			response = await this.put(comments)
		}
		if (!response.ok) { throw new Error(`HTTP ${response.status}`) }
		// El ETag nuevo llega en la respuesta o, si no, se vuelve a pedir
		this.etag = response.headers.get('ETag') || (await this.refreshEtag())
		return comments
	}

	async refreshEtag() {
		try {
			const response = await fetch(this.url, { method: 'HEAD', credentials: 'same-origin', headers: this.headers() })
			return response.headers.get('ETag')
		} catch {
			return null
		}
	}
}

export function mergeComments(remote, local) {
	const byId = new Map(remote.map((c) => [c.id, c]))
	for (const comment of local) {
		const other = byId.get(comment.id)
		if (!other || (comment.updated || '') >= (other.updated || '')) { byId.set(comment.id, comment) }
	}
	return [...byId.values()].filter((c) => !c.deleted).sort((a, b) => (a.created || '').localeCompare(b.created || ''))
}
