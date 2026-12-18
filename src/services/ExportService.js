import { buildPropertyView } from './PropertiesService'

const lang = () => (document.documentElement.lang || 'en').toLowerCase().split(/[-_]/)[0]

// ---------------------------------------------------------------------------
// Formatos de salida. Una tabla es un array de filas; cada celda es una cadena,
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

const CRC_TABLE = (() => {
	const table = new Uint32Array(256)
	for (let n = 0; n < 256; n++) {
		let c = n
		for (let k = 0; k < 8; k++) { c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1 }
		table[n] = c >>> 0
	}
	return table
})()

function crc32(bytes) {
	let crc = 0xFFFFFFFF
	for (let i = 0; i < bytes.length; i++) { crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8) }
	return (crc ^ 0xFFFFFFFF) >>> 0
}

// ZIP sin compresión (método "store"), suficiente para un documento de hoja de datos.
function zip(files) {
	const encoder = new TextEncoder()
	const chunks = []
	const central = []
	let offset = 0
	const u16 = (v) => [v & 0xFF, (v >>> 8) & 0xFF]
	const u32 = (v) => [v & 0xFF, (v >>> 8) & 0xFF, (v >>> 16) & 0xFF, (v >>> 24) & 0xFF]
	for (const [name, content] of files) {
		const nameBytes = encoder.encode(name)
		const data = encoder.encode(content)
		const crc = crc32(data)
		const header = Uint8Array.from([
			...u32(0x04034B50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21),
			...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nameBytes.length), ...u16(0),
		])
		chunks.push(header, nameBytes, data)
		central.push(Uint8Array.from([
			...u32(0x02014B50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21),
			...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nameBytes.length), ...u16(0), ...u16(0),
			...u16(0), ...u16(0), ...u32(0), ...u32(offset),
		]), nameBytes)
		offset += header.length + nameBytes.length + data.length
	}
	let centralSize = 0
	for (const part of central) { centralSize += part.length }
	const end = Uint8Array.from([
		...u32(0x06054B50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length),
		...u32(centralSize), ...u32(offset), ...u16(0),
	])
	return new Blob([...chunks, ...central, end], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

const xmlEscape = (text) => String(text)
	// eslint-disable-next-line no-control-regex
	.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
	.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function columnName(index) {
	let name = ''
	for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) { name = String.fromCharCode(65 + ((n - 1) % 26)) + name }
	return name
}

// Hoja de datos en formato abierto .xlsx (Office Open XML): cabecera en negrita, fila fija y filtros.
export function toSpreadsheet(table, sheetName = 'Datos') {
	const rows = table.map((row, r) => {
		const cells = row.map((value, c) => {
			if (value === null || value === undefined || value === '') { return '' }
			const ref = `${columnName(c)}${r + 1}`
			const style = r === 0 ? ' s="1"' : ''
			if (typeof value === 'number' && Number.isFinite(value)) { return `<c r="${ref}"${style}><v>${value}</v></c>` }
			return `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`
		}).join('')
		return `<row r="${r + 1}">${cells}</row>`
	}).join('')
	const width = Math.max(1, ...table.map((row) => row.length))
	const lastCell = `${columnName(width - 1)}${Math.max(1, table.length)}`
	const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
	const sheet = `${xml}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">`
		+ '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
		+ '<cols><col min="1" max="' + width + '" width="22" customWidth="1"/></cols>'
		+ `<sheetData>${rows}</sheetData><autoFilter ref="A1:${lastCell}"/></worksheet>`
	return zip([
		['[Content_Types].xml', `${xml}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
		['_rels/.rels', `${xml}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
		['xl/workbook.xml', `${xml}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${xmlEscape(sheetName.slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
		['xl/_rels/workbook.xml.rels', `${xml}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
		['xl/styles.xml', `${xml}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
		['xl/worksheets/sheet1.xml', sheet],
	])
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

export function saveTable(table, format, baseName, sheetName) {
	if (format === 'csv') {
		download(`${baseName}.csv`, toCsv(table))
	} else {
		download(`${baseName}.xlsx`, toSpreadsheet(table, sheetName))
	}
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
	const fixed = ['ExpressID', 'GlobalId', t('name'), t('ifcType'), t('discipline'), t('level'), t('system')]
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
				id, entity.GlobalId?.value ?? null, entity.Name?.value ?? null, view.className,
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
