// Comentarios desde un enlace público: sin acceso WebDAV al archivo de comentarios, se leen y se
// crean a través de la app, que solo entrega los hechos desde enlaces públicos.

const NAME_KEY = 'ifcviewer.visitorName'

// Token y ruta del archivo a partir de la URL WebDAV pública (…/public.php/dav/files/{token}/{ruta})
export function parsePublicSource(source) {
	const url = new URL(source, window.location.href)
	const match = url.pathname.match(/\/public\.php\/(?:dav\/files\/([^/]+)|webdav)(\/.*)?$/)
	if (!match) { return null }
	const token = match[1] || window.location.pathname.match(/\/s\/([^/]+)/)?.[1]
	if (!token) { return null }
	const path = (match[2] || '').split('/').filter(Boolean).map(decodeURIComponent).join('/')
	return { token, path }
}

export function visitorName() {
	try { return window.localStorage.getItem(NAME_KEY) || '' } catch { return '' }
}

export function saveVisitorName(name) {
	try { window.localStorage.setItem(NAME_KEY, name) } catch { /* sin almacenamiento */ }
}

export default class PublicCommentsService {

	constructor({ token, path }) {
		const route = `/apps/ifcviewer/s/${encodeURIComponent(token)}/comments`
		this.url = window.OC?.generateUrl ? window.OC.generateUrl(route) : `/index.php${route}`
		this.path = path
		this.config = null
	}

	headers(extra = {}) {
		const requesttoken = window.OC?.requestToken || document.head?.dataset?.requesttoken || ''
		return { requesttoken, 'X-Requested-With': 'XMLHttpRequest', ...extra }
	}

	async load() {
		const query = this.path ? `?path=${encodeURIComponent(this.path)}` : ''
		const data = await this.request(this.url + query, { headers: this.headers() })
		this.config = data.config || null
		return { enabled: !!data.enabled, comments: data.comments || [] }
	}

	async add(comment) {
		const data = await this.request(this.url, {
			method: 'POST',
			headers: this.headers({ 'Content-Type': 'application/json' }),
			body: JSON.stringify({ ...comment, path: this.path }),
		})
		return data.comment
	}

	async request(url, options) {
		const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store', ...options })
		if (!response.ok) {
			const error = new Error(`HTTP ${response.status}`)
			error.status = response.status
			throw error
		}
		return response.json()
	}
}
