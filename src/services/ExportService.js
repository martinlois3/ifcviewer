import { buildPropertyView } from './PropertiesService'

const lang = () => (document.documentElement.lang || 'en').toLowerCase().split(/[-_]/)[0]

// ---------------------------------------------------------------------------
// Formato de salida: CSV. Una tabla es un array de filas; cada celda es una cadena,
// un número o null (vacía).
// ---------------------------------------------------------------------------

// CSV en UTF-8 con BOM (para que las aplicaciones de hoja de datos reconozcan los acentos).
// Con coma decimal (es, gl) el separador es ";" y los números salen con coma.
export function toCsv(table) {
	const decimalComma = lang() !== 'en'
	const separator = decimalComma ? ';' : ','
	const cell = (value) => {
		if (value === null || value === undefined) { return '' }
		let text = typeof value === 'number' ? String(value) : String(value)
		if (typeof value === 'number' && decimalComma) { text = text.replace('.', ',') }
		return /[";,\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
	}
	return '\uFEFF' + table.map((row) => row.map(cell).join(separator)).join('\r\n') + '\r\n'
}

export function download(filename, content, mime = 'text/csv;charset=utf-8') {
	const blob = content instanceof Blob ? content : new Blob([content], { type: mime })
	const url = URL.createObjectURL(blob)
	const link = document.createElement('a')
	link.href = url
	link.download = filename
	document.body.appendChild(link)
	link.click()
	link.remove()
	setTimeout(() => URL.revokeObjectURL(url), 10000)
}

export function saveCsv(table, baseName) {
	download(`${baseName}.csv`, toCsv(table))
}

// ---------------------------------------------------------------------------
// Tablas
// ---------------------------------------------------------------------------

// Propiedades del elemento seleccionado: Conjunto | Propiedad | Valor
export function selectionTable(propertyView, t) {
	const table = [[t('exportSet'), t('exportProperty'), t('exportValue')]]
	for (const set of propertyView.others) {
		for (const row of set.rows) { table.push([set.name, row.label, row.value]) }
	}
	return table
}

const yieldToUi = () => new Promise((resolve) => setTimeout(resolve))

// Una fila por elemento: datos fijos + una columna por cada propiedad de Identificación/Características
// que aparezca en algún elemento (las numéricas salen como número, con la unidad en la cabecera).
export async function elementsTable({ model, ids, records, containerNames, t, onProgress, isCancelled }) {
	const federated = model.members().length > 1
	const fixed = ['ExpressID', ...(federated ? [t('file')] : []), 'GlobalId', t('name'), t('ifcType'), t('discipline'), t('level'), t('system')]
	const columns = new Map() // clave de columna -> índice dentro de las propiedades
	const dataRows = []
	let done = 0
	for (const id of ids) {
		if (isCancelled?.()) { return null }
		const entity = model.getLine(id)
		if (!entity) { continue }
		const view = await buildPropertyView(model, entity, t)
		const record = records.get(id)
		const values = new Map()
		for (const group of view.groups) {
			for (const row of group.rows) {
				const key = row.unit ? `${row.label} (${row.unit})` : row.label
				if (fixed.includes(key) || fixed.includes(row.label)) { continue }
				if (!columns.has(key)) { columns.set(key, columns.size) }
				values.set(key, row.number ?? row.value)
			}
		}
		dataRows.push({
			fixed: [
				entity.localID ?? id, ...(federated ? [model.fileName(id)] : []), entity.GlobalId?.value ?? null, entity.Name?.value ?? null, view.className,
				view.discipline, containerNames.get(record?.container) || null, record?.system || null,
			],
			values,
		})
		done++
		if (done % 40 === 0) {
			onProgress?.(done, ids.length)
			await yieldToUi()
		}
	}
	const keys = [...columns.keys()]
	return [
		[...fixed, ...keys],
		...dataRows.map((r) => [...r.fixed, ...keys.map((key) => r.values.get(key) ?? null)]),
	]
}

// Guarda el CSV en la misma carpeta de Nextcloud que el archivo abierto (WebDAV), sin sobrescribir:
// si el nombre existe añade " (2)", " (3)"... Devuelve el nombre guardado o null si no es posible.
export async function saveCsvToFolder(sourceUrl, table, baseName) {
	return saveBlobToFolder(sourceUrl, new Blob([toCsv(table)], { type: 'text/csv;charset=utf-8' }), baseName, 'csv', 'text/csv;charset=utf-8')
}

// Guarda un archivo en la misma carpeta de Nextcloud que el modelo, sin sobrescribir (" (2)", " (3)"…).
// Devuelve el nombre usado, o null si no se puede (por ejemplo, en la página pública).
export async function saveBlobToFolder(sourceUrl, blob, baseName, extension, mime) {
	const base = new URL(sourceUrl, window.location.href)
	if (!/\/remote\.php\/dav\/files\//.test(base.pathname)) { return null }
	const folder = new URL('./', base)
	for (let n = 1; n <= 50; n++) {
		const name = n === 1 ? `${baseName}.${extension}` : `${baseName} (${n}).${extension}`
		const response = await fetch(new URL(encodeURIComponent(name), folder).href, {
			method: 'PUT',
			credentials: 'same-origin',
			headers: { requesttoken: window.OC?.requestToken || '', 'Content-Type': mime, 'If-None-Match': '*' },
			body: blob,
		})
		if (response.status === 412) { continue }
		if (!response.ok) { throw new Error(`HTTP ${response.status}`) }
		return name
	}
	return null
}
