// Modelo de incidencias (comentarios con flujo de trabajo), alineado con los "topics" de BCF 2.1:
// estado, tipo, prioridad, responsable, fecha límite, etiquetas y respuestas.
// Las listas (estados, tipos, prioridades) tienen valores por defecto traducidos y se pueden
// personalizar por archivo; los comentarios guardan el id, no el texto.
import { t } from '../i18n'

const DEFAULTS = {
	statuses: [
		{ id: 'open', key: 'incStatusOpen', done: false },
		{ id: 'active', key: 'incStatusActive', done: false },
		{ id: 'resolved', key: 'incStatusResolved', done: true },
		{ id: 'closed', key: 'incStatusClosed', done: true },
	],
	types: [
		{ id: 'issue', key: 'incTypeIssue' },
		{ id: 'clash', key: 'incTypeClash' },
		{ id: 'request', key: 'incTypeRequest' },
		{ id: 'task', key: 'incTypeTask' },
		{ id: 'info', key: 'incTypeInfo' },
	],
	priorities: [
		{ id: 'high', key: 'incPrioHigh' },
		{ id: 'medium', key: 'incPrioMedium' },
		{ id: 'low', key: 'incPrioLow' },
	],
}

function list(stored, name) {
	const items = Array.isArray(stored?.[name]) && stored[name].length ? stored[name] : DEFAULTS[name]
	return items.map((item) => {
		const base = DEFAULTS[name].find((d) => d.id === item.id)
		return {
			id: item.id,
			label: item.label || (base ? t(base.key) : item.id),
			...(name === 'statuses' ? { done: !!(item.done ?? base?.done) } : {}),
		}
	})
}

// Configuración efectiva (con textos traducidos) a partir de lo guardado en el archivo
export function effectiveConfig(stored) {
	return {
		statuses: list(stored, 'statuses'),
		types: list(stored, 'types'),
		priorities: list(stored, 'priorities'),
		labels: Array.isArray(stored?.labels) ? stored.labels.filter(Boolean) : [],
	}
}

// Lo que se guarda: listas completas con su texto, para que el archivo sea autosuficiente
export function storableConfig(config) {
	const clean = (items, withDone) => items
		.filter((i) => String(i.label || '').trim())
		.map((i) => ({ id: i.id, label: String(i.label).trim(), ...(withDone ? { done: !!i.done } : {}) }))
	return {
		statuses: clean(config.statuses, true),
		types: clean(config.types, false),
		priorities: clean(config.priorities, false),
		labels: (config.labels || []).map((l) => String(l).trim()).filter(Boolean),
	}
}

export function newItemId(prefix) {
	return `${prefix}-${Math.random().toString(36).slice(2, 8)}`
}

export function statusOf(comment) {
	return comment.status || (comment.resolved ? 'resolved' : 'open')
}

export function typeOf(comment) {
	return comment.type || (comment.clashKey ? 'clash' : 'issue')
}

export function isDone(config, comment) {
	const status = config.statuses.find((s) => s.id === statusOf(comment))
	return status ? status.done : !!comment.resolved
}

export function labelOf(items, id) {
	return items.find((i) => i.id === id)?.label || id || ''
}

// Primer estado "abierto" y primer estado "resuelto" de la configuración
export function firstOpen(config) { return (config.statuses.find((s) => !s.done) || config.statuses[0]).id }
export function firstDone(config) { return (config.statuses.find((s) => s.done) || config.statuses[config.statuses.length - 1]).id }

// Cambios de un comentario al pasar a un estado (mantiene `resolved` para chinchetas, Deck y datos antiguos)
export function statusPatch(config, statusId) {
	const status = config.statuses.find((s) => s.id === statusId)
	return { status: statusId, resolved: !!status?.done, updated: new Date().toISOString() }
}

// Quita del conjunto lo que no es del estándar: para el formato `.comentarios.json` no hace falta,
// pero el BCF necesitará estos valores como texto.
export function bcfValues(config, comment) {
	return {
		status: labelOf(config.statuses, statusOf(comment)),
		type: labelOf(config.types, typeOf(comment)),
		priority: comment.priority ? labelOf(config.priorities, comment.priority) : '',
	}
}

// Usuarios de Nextcloud (API de compartir) para el campo "Responsable"
export async function searchUsers(query) {
	const q = String(query || '').trim()
	if (q.length < 1) { return [] }
	const base = (window.OC?.generateUrl?.('') || '/index.php/').replace(/index\.php\/?$/, '')
	const url = `${base}ocs/v2.php/apps/files_sharing/api/v1/sharees?format=json&search=${encodeURIComponent(q)}&itemType=file&perPage=8&lookup=false`
	const response = await fetch(url, { credentials: 'same-origin', headers: { 'OCS-APIREQUEST': 'true', Accept: 'application/json' } })
	if (!response.ok) { return [] }
	const data = (await response.json())?.ocs?.data
	const found = [...(data?.exact?.users || []), ...(data?.users || [])]
	const seen = new Set()
	return found
		.map((u) => ({ id: u.value?.shareWith, name: u.label || u.value?.shareWith }))
		.filter((u) => u.id && !seen.has(u.id) && seen.add(u.id))
}
