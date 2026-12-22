import test from 'node:test'
import assert from 'node:assert/strict'
import { buildBcf, cameraXml, toGuid, xmlEscape } from '../src/services/BcfService.js'
import { effectiveConfig } from '../src/services/IncidentModel.js'
import { crc32 } from '../src/services/ZipWriter.js'

// Lee un ZIP sin compresión: nombre -> contenido
async function unzip(blob) {
	const bytes = Buffer.from(await blob.arrayBuffer())
	const files = new Map()
	for (let at = 0; bytes.readUInt32LE(at) === 0x04034b50;) {
		const size = bytes.readUInt32LE(at + 18)
		const nameLength = bytes.readUInt16LE(at + 26)
		const name = bytes.toString('utf8', at + 30, at + 30 + nameLength)
		const data = bytes.subarray(at + 30 + nameLength, at + 30 + nameLength + size)
		assert.equal(crc32(data), bytes.readUInt32LE(at + 14), name)
		files.set(name, data.toString('utf8'))
		at += 30 + nameLength + size
	}
	return files
}

const comment = {
	id: 'c1',
	text: 'Revisar <conducto> & soporte\nSegunda línea',
	authorId: 'ana',
	created: '2026-12-22T10:00:00Z',
	priority: 'high',
	labels: ['INS'],
	globalIds: ['0Sz9eFcyTF8fVtp9euY0WA', 'corto'],
	camera: { position: [10, 5, 10], target: [0, 0, 0], fov: 50 },
	replies: [{ id: 'r1', text: 'Hecho', author: 'Visitante', created: '2026-12-22T11:00:00Z' }],
}

test('toGuid es estable y tiene formato GUID', () => {
	assert.match(toGuid('abc'), /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
	assert.equal(toGuid('abc'), toGuid('abc'))
	assert.notEqual(toGuid('abc'), toGuid('abd'))
})

test('xmlEscape escapa marcas y quita caracteres de control', () => {
	assert.equal(xmlEscape('a<b>&"\u0001'), 'a&lt;b&gt;&amp;&quot;')
})

test('la cámara pasa de Y arriba a Z arriba', () => {
	const xml = cameraXml({ position: [1, 2, 3], target: [1, 2, 0] })
	assert.match(xml, /<CameraViewPoint><X>1\.000000<\/X><Y>-3\.000000<\/Y><Z>2\.000000<\/Z>/)
	assert.match(xml, /<CameraDirection><X>0\.00000000<\/X><Y>1\.00000000<\/Y>/)
})

test('buildBcf genera tema, punto de vista y elementos', async () => {
	const files = await unzip(await buildBcf({ comments: [comment], config: effectiveConfig(), files: [{ name: 'a.ifc' }], projectName: 'P', projectId: '7' }))
	const topic = toGuid('c1')
	const view = toGuid('c1/viewpoint')
	const markup = files.get(`${topic}/markup.bcf`)
	assert.ok(files.has('bcf.version'))
	assert.ok(markup.includes('<Title>Revisar &lt;conducto&gt; &amp; soporte</Title>'))
	assert.ok(markup.includes('TopicStatus="Abierta"'))
	assert.ok(markup.includes('<Priority>Alta</Priority>'))
	assert.ok(markup.includes('<Comment>Hecho</Comment>'))
	const selection = files.get(`${topic}/${view}.bcfv`)
	assert.ok(selection.includes('IfcGuid="0Sz9eFcyTF8fVtp9euY0WA"'))
	assert.ok(!selection.includes('corto'))
})
