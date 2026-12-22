// Comentarios del modelo: se guardan en la base de datos de Nextcloud a través de la app, con la
// sesión del usuario.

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
		const url = new URL(sourceUrl, window.location.href)
		const match = url.pathname.match(/\/remote\.php\/(?:dav\/files\/[^/]+|webdav)(\/.+)$/)
		if (!match) { throw new Error('Origen sin comentarios') }
		const path = match[1].split('/').map(decodeURIComponent).join('/')
		const route = '/apps/ifcviewer/api/comments'
		const base = window.OC?.generateUrl ? window.OC.generateUrl(route) : `/index.php${route}`
		this.url = `${base}?path=${encodeURIComponent(path)}`
		// Versión leída; el servidor rechaza el guardado si otra persona escribió entretanto
		this.revision = 0
		// Todos los registros del archivo, incluidas las lápidas de los borrados (deleted: true)
		this.all = []
		// Tarjetas de Deck enviadas: [{boardId, stackId, cardId, ids: [id de comentario por línea]}]
		this.decks = []
		// Listas personalizadas (estados, tipos, prioridades, etiquetas); null = valores por defecto
		this.config = null
		this.configDirty = false
		// ¿Se admiten comentarios desde enlaces públicos para este modelo?
		this.publicComments = false
		this.publicDirty = false
	}

	headers(extra = {}) {
		return { requesttoken: requestToken(), 'X-Requested-With': 'XMLHttpRequest', ...extra }
	}

	async fetchAll() {
		const response = await fetch(this.url, { credentials: 'same-origin', headers: this.headers(), cache: 'no-store' })
		if (!response.ok) { throw httpError(response.status) }
		const { revision, data } = await response.json()
		this.revision = revision
		if (data?.config && typeof data.config === 'object' && !this.configDirty) { this.config = data.config }
		if (!this.publicDirty) { this.publicComments = data?.publicComments === true }
		if (Array.isArray(data?.decks)) { this.decks = data.decks }
		else if (data?.deck && typeof data.deck === 'object') { this.decks = [{ ...data.deck, ids: null }] }
		return Array.isArray(data?.comments) ? data.comments : []
	}

	// Devuelve los comentarios visibles (vacío si todavía no existe el archivo)
	async load() {
		this.all = await this.fetchAll()
		return this.all.filter((c) => !c.deleted)
	}

	// Guarda las listas personalizadas (estados, tipos, prioridades, etiquetas)
	async saveConfig(config) {
		this.config = config
		this.configDirty = true
		return this.save(this.all.filter((c) => !c.deleted))
	}

	// Activa o desactiva los comentarios desde enlaces públicos
	async savePublicComments(enabled) {
		this.publicComments = enabled
		this.publicDirty = true
		try {
			return await this.save(this.all.filter((c) => !c.deleted))
		} finally {
			this.publicDirty = false
		}
	}

	// Guarda la lista de tarjetas de Deck enlazadas
	async saveDecks(decks) {
		this.decks = decks
		return this.save(this.all.filter((c) => !c.deleted))
	}

	// Guarda la lista. Antes de escribir se vuelve a leer y se funde con lo que haya,
	// de modo que los comentarios que otra persona añadió a la vez no se pierden.
	async save(next, attempt = 0) {
		const now = new Date().toISOString()
		const tombstones = this.all
			.filter((c) => !c.deleted && !next.some((n) => n.id === c.id))
			.map((c) => ({ id: c.id, created: c.created, deleted: true, updated: now }))
		const local = [...next, ...tombstones, ...this.all.filter((c) => c.deleted)]
		// fetchAll() sustituye this.decks por lo guardado: se funde con lo local (gana lo local)
		const localDecks = this.decks
		const localConfig = this.config
		const merged = mergeComments(await this.fetchAll(), local)
		const byCard = new Map(this.decks.map((d) => [d.cardId, d]))
		for (const d of localDecks) { byCard.set(d.cardId, d) }
		this.decks = [...byCard.values()]
		if (this.configDirty) { this.config = localConfig }
		const data = { version: VERSION, comments: merged, ...(this.decks.length ? { decks: this.decks } : {}), ...(this.config ? { config: this.config } : {}), ...(this.publicComments ? { publicComments: true } : {}) }
		const response = await fetch(this.url, {
			method: 'PUT',
			credentials: 'same-origin',
			headers: this.headers({ 'Content-Type': 'application/json' }),
			body: JSON.stringify({ revision: this.revision, data }),
		})
		if (response.status === 409 && attempt < 4) { return this.save(next, attempt + 1) }
		if (!response.ok) { throw httpError(response.status) }
		this.revision = (await response.json()).revision
		this.all = merged
		this.configDirty = false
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
