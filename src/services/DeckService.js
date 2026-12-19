// Conexión con la app Deck de Nextcloud (API REST con la sesión del usuario).
// Un conjunto de comentarios se envía como UNA tarjeta cuya descripción es una lista de tareas
// en markdown (`- [ ]` / `- [x]`); al reenviar se actualiza la misma tarjeta.

const BASE = '/apps/deck/api/v1.0'

function root() {
	const url = window.OC?.generateUrl?.('') || '/index.php/'
	return url.replace(/\/$/, '')
}

function requestToken() {
	return window.OC?.requestToken || document.head?.dataset?.requesttoken || ''
}

function headers(json = false) {
	return {
		requesttoken: requestToken(),
		'OCS-APIREQUEST': 'true',
		'X-Requested-With': 'XMLHttpRequest',
		Accept: 'application/json',
		...(json ? { 'Content-Type': 'application/json' } : {}),
	}
}

async function call(path, { method = 'GET', body } = {}) {
	const response = await fetch(`${root()}${BASE}${path}`, {
		method,
		credentials: 'same-origin',
		headers: headers(body !== undefined),
		body: body !== undefined ? JSON.stringify(body) : undefined,
	})
	if (!response.ok) {
		const error = new Error(`HTTP ${response.status}`)
		error.status = response.status
		throw error
	}
	return response.status === 204 ? null : response.json().catch(() => null)
}

// Tableros en los que el usuario puede crear tarjetas, con sus columnas y usuarios
export async function listBoards() {
	const boards = await call('/boards?details=true')
	return (boards || [])
		.filter((b) => !b.archived && !b.deletedAt && b.permissions?.PERMISSION_EDIT)
		.map((b) => {
			const people = new Map()
			if (b.owner?.uid) { people.set(b.owner.uid, b.owner.displayname || b.owner.uid) }
			for (const u of b.users || []) {
				if (u.participant?.uid) { people.set(u.participant.uid, u.participant.displayname || u.participant.uid) }
			}
			return {
				id: b.id,
				title: b.title,
				stacks: (b.stacks || []).filter((s) => !s.deletedAt).sort((x, y) => x.order - y.order).map((s) => ({ id: s.id, title: s.title })),
				users: [...people].map(([id, name]) => ({ id, name })),
			}
		})
}

// Las columnas no vienen siempre con el listado de tableros
export async function listStacks(boardId) {
	const stacks = await call(`/boards/${boardId}/stacks`)
	return (stacks || []).sort((x, y) => x.order - y.order).map((s) => ({ id: s.id, title: s.title }))
}

export async function getCard(link) {
	try {
		const card = await call(`/boards/${link.boardId}/stacks/${link.stackId}/cards/${link.cardId}`)
		return card && !card.deletedAt ? card : null
	} catch (error) {
		if (error.status === 404 || error.status === 403) { return null }
		throw error
	}
}

// Crea o actualiza la tarjeta. Devuelve el enlace {boardId, stackId, cardId}
export async function sendCard({ link, boardId, stackId, title, description, due, userId }) {
	const duedate = due ? new Date(`${due}T12:00:00`).toISOString() : null
	let existing = null
	if (link && link.boardId === boardId) { existing = await getCard(link) }
	let card
	if (existing) {
		const stack = existing.stackId
		card = await call(`/boards/${boardId}/stacks/${stack}/cards/${existing.id}`, {
			method: 'PUT',
			body: {
				title,
				description,
				type: existing.type || 'plain',
				owner: existing.owner?.uid || existing.owner,
				order: existing.order || 0,
				duedate,
			},
		})
		card = card || existing
		stackId = stack
	} else {
		card = await call(`/boards/${boardId}/stacks/${stackId}/cards`, {
			method: 'POST',
			body: { title, description, type: 'plain', order: 999, ...(duedate ? { duedate } : {}) },
		})
	}
	const cardId = card.id
	if (userId) {
		const assigned = (card.assignedUsers || []).some((a) => a.participant?.uid === userId)
		if (!assigned) {
			await call(`/boards/${boardId}/stacks/${stackId}/cards/${cardId}/assignUser`, { method: 'PUT', body: { userId } })
		}
	}
	return { boardId, stackId, cardId, existed: !!existing }
}

export function cardUrl(link) {
	return `${window.location.origin}${root()}/apps/deck/card/${link.cardId}`
}

// Descripción en markdown: una casilla por comentario
export function buildDescription({ comments, fileName, fileUrl, t }) {
	const lines = []
	lines.push(`${t('deckDescFile')}: ${fileUrl ? `[${fileName}](${fileUrl})` : fileName}`)
	lines.push('')
	comments.forEach((c, i) => {
		const text = String(c.text || '').replace(/\s*\n\s*/g, ' ').trim()
		const extras = [c.elementName, c.globalId ? `GlobalId ${c.globalId}` : ''].filter(Boolean).join(' · ')
		lines.push(`- [${c.resolved ? 'x' : ' '}] ${i + 1}. ${text}${extras ? ` — ${extras}` : ''} (${c.author || ''})`)
	})
	return lines.join('\n')
}

// Casillas de la descripción, en orden. El editor de Deck puede reescribir el markdown
// (`* [x]`, `1\.` con la barra, saltos CRLF…), así que se acepta cualquier viñeta y el número
// con o sin barra. Devuelve [{n, checked}] (n = número de línea o null si no lo trae).
export function parseChecks(description) {
	const items = []
	for (const raw of String(description || '').split(/\r?\n/)) {
		const m = raw.match(/^\s*(?:[-*+]|\d+[.)])\s+\[([ xX])\]\s*(?:(\d+)\s*\\?\.)?/)
		if (m) { items.push({ n: m[2] ? Number(m[2]) : null, checked: m[1] !== ' ' }) }
	}
	return items
}

// Estado por posición del comentario (1, 2, …): {1: true, 2: false}
export function checksByNumber(description) {
	const checks = {}
	parseChecks(description).forEach((item, i) => { checks[item.n ?? i + 1] = item.checked })
	return checks
}

// Cambia solo una casilla de la descripción (conserva lo que se haya editado en Deck)
export async function setCheckbox(link, number, checked) {
	const card = await getCard(link)
	if (!card) { return false }
	const re = new RegExp(`^(\\s*(?:[-*+]|\\d+[.)])\\s+\\[)[ xX](\\]\\s*${number}\\s*\\\\?\\.)`, 'm')
	const current = card.description || ''
	if (!re.test(current)) { return false }
	const description = current.replace(re, `$1${checked ? 'x' : ' '}$2`)
	if (description === current) { return true }
	await call(`/boards/${link.boardId}/stacks/${card.stackId}/cards/${card.id}`, {
		method: 'PUT',
		body: {
			title: card.title,
			description,
			type: card.type || 'plain',
			owner: card.owner?.uid || card.owner,
			order: card.order || 0,
			duedate: card.duedate || null,
		},
	})
	return true
}
