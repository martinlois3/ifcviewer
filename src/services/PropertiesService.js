import config from '../config/properties.json'

const NO_VALUE = new Set(['NOTKNOWN', 'UNKNOWN', 'NOTDEFINED', 'USERDEFINED', 'NULL'])
const QUANTITY_KEYS = ['LengthValue', 'AreaValue', 'VolumeValue', 'WeightValue', 'CountValue', 'TimeValue']

function lang() {
	return (document.documentElement.lang || 'en').toLowerCase().split(/[-_]/)[0]
}

function localized(entry) {
	return entry?.[lang()] ?? entry?.en ?? entry?.es ?? ''
}

function rawValue(prop) {
	if (prop.NominalValue !== undefined && prop.NominalValue !== null) { return prop.NominalValue.value }
	if (Array.isArray(prop.EnumerationValues)) { return prop.EnumerationValues.map((v) => v.value).join(', ') }
	if (Array.isArray(prop.ListValues)) { return prop.ListValues.map((v) => v.value).join(', ') }
	for (const key of QUANTITY_KEYS) {
		if (prop[key] !== undefined && prop[key] !== null) { return prop[key].value }
	}
	return null
}

// -> { psets: [{ name, props: [{ name, raw }] }], map: { 'Pset.Prop': raw } }
async function readPropertySets(model, expressID) {
	// Propiedades del propio elemento y, además, las definidas en su tipo (IfcRelDefinesByType),
	// que es donde las deja el software de origen en muchos objetos de catálogo.
	const own = await model.api.properties.getPropertySets(model.modelID, expressID, true)
	let typed = []
	try {
		typed = await model.api.properties.getPropertySets(model.modelID, expressID, true, true)
	} catch (error) {
		typed = []
	}
	const seen = new Set(own.map((set) => set.expressID))
	const ownNames = new Set(own.map((set) => set.Name?.value))
	// Si el elemento y su tipo tienen un conjunto con el mismo nombre, manda el del elemento
	const sets = [...own, ...typed.filter((set) => !seen.has(set.expressID) && !ownNames.has(set.Name?.value))]
	const psets = []
	const map = {}
	for (const set of sets) {
		const name = set.Name?.value
		if (!name) { continue }
		const items = set.HasProperties ?? set.Quantities ?? []
		const props = []
		for (const item of items) {
			const propName = item.Name?.value
			const raw = rawValue(item)
			if (!propName || raw === null || raw === undefined || raw === '') { continue }
			props.push({ name: propName, raw })
			map[`${name}.${propName}`] = raw
		}
		psets.push({ name, props })
	}
	return { psets, map }
}

function format(raw, { unit, scale, dec } = {}, t, hideZero = false) {
	if (raw === null || raw === undefined || raw === '') { return null }
	if (raw === true || raw === 'T' || raw === '.T.') { return t('yes') }
	if (raw === false || raw === 'F' || raw === '.F.') { return t('no') }
	if (typeof raw === 'string') {
		const text = raw.replace(/^\.(.*)\.$/, '$1').trim()
		return !text || NO_VALUE.has(text.toUpperCase()) ? null : text
	}
	if (typeof raw !== 'number' || !Number.isFinite(raw)) { return String(raw) }
	if (hideZero && raw === 0) { return null }
	const number = (raw * (scale ?? 1)).toLocaleString(lang(), { maximumFractionDigits: dec ?? 4 })
	return unit ? `${number} ${unit}` : number
}

function matches(conditions, map, systemName, propNames) {
	return conditions.some((c) => {
		if (c.pset && !Object.keys(map).some((k) => k.startsWith(`${c.pset}.`))) { return false }
		if (c.prop && !propNames.has(c.prop)) { return false }
		if (c.system && !new RegExp(c.system, 'i').test(systemName)) { return false }
		return true
	})
}

function detectDiscipline(map, psets) {
	const systemName = String(map['TeKton3D_Pset_Etiquetas.TK_ETQ_Sistema'] ?? '')
	const propNames = new Set(psets.flatMap((p) => p.props.map((x) => x.name)))
	return config.disciplines.find((d) => matches(d.match, map, systemName, propNames))?.id ?? 'general'
}

/**
 * Vista de propiedades de un elemento:
 * { discipline, className, groups: [{ title, rows }], others: [{ name, rows }] }
 */
export async function buildPropertyView(model, entity, t) {
	const { psets, map } = await readPropertySets(model, entity.expressID)
	const discipline = detectDiscipline(map, psets)
	const className = model.api.GetNameFromTypeCode(entity.type) || String(entity.type)

	// `number` y `unit` permiten exportar los valores numéricos como números (ya con la escala aplicada)
	const toRows = (fields, hideZero) => fields
		.map((field) => {
			const raw = map[field.p]
			const isNumber = typeof raw === 'number' && Number.isFinite(raw)
			return {
				label: localized(config.labels[field.l]),
				value: format(raw, field, t, hideZero),
				number: isNumber ? Number((raw * (field.scale ?? 1)).toFixed(6)) : null,
				unit: isNumber ? (field.unit ?? '') : '',
			}
		})
		.filter((row) => row.value !== null)

	const profile = config.profiles[discipline]
	const classKey = className.toUpperCase()
	const fields = profile ? (profile[classKey] ?? profile['*'] ?? []) : []
	const groups = [
		{ title: t('identification'), rows: toRows(config.common, false) },
		{ title: t('characteristics'), rows: toRows(fields, true) },
	].filter((g) => g.rows.length)

	const others = psets
		.filter((p) => !config.hiddenPsets.includes(p.name))
		.map((p) => ({
			name: p.name,
			rows: p.props
				.map((x) => ({ label: x.name, value: format(x.raw, {}, t) }))
				.filter((row) => row.value !== null),
		}))
		.filter((p) => p.rows.length)

	others.push({
		name: 'IFC',
		rows: [
			['ExpressID', entity.expressID],
			[t('name'), entity.Name?.value],
			[t('ifcType'), className],
			['GlobalId', entity.GlobalId?.value],
			[t('objectType'), entity.ObjectType?.value],
			[t('tag'), entity.Tag?.value],
		].filter(([, v]) => v !== null && v !== undefined && v !== '').map(([label, value]) => ({ label, value: String(value) })),
	})

	return { discipline: localized(config.names[discipline]), className, groups, others }
}
