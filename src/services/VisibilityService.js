import { IFCRELASSIGNSTOGROUP } from 'web-ifc'

// Índice de un archivo: para cada elemento con geometría se guarda su contenedor espacial (planta…),
// su clase IFC, su sistema (IfcSystem / grupo) y el archivo. `keyByName` agrupa las plantas de
// distintos archivos por nombre ("Planta baja" de todas las disciplinas es una sola entrada).
function indexModel(model, tree, ids, keyByName) {
	const systemOf = new Map()
	try {
		for (const relID of model.lineIDsWithType(IFCRELASSIGNSTOGROUP)) {
			const rel = model.getLocal(relID)
			const groupID = rel?.RelatingGroup?.value
			const group = groupID ? model.getLocal(groupID) : null
			const name = group?.Name?.value
			if (!name) { continue }
			for (const ref of rel.RelatedObjects ?? []) {
				const gid = model.gid(ref.value)
				if (!systemOf.has(gid)) { systemOf.set(gid, name) }
			}
		}
	} catch (error) {
		console.warn('ifcviewer: no se pudieron leer los sistemas', error)
	}

	const records = new Map()
	const containerNames = new Map([[-1, '']])
	const record = (id, container) => ({
		container,
		type: model.typeName(id).replace(/^Ifc/, ''),
		system: systemOf.get(id) ?? '',
		file: model.name,
	})

	const walk = (node, container) => {
		let current = container
		if (ids.has(node.expressID)) {
			if (!records.has(node.expressID)) { records.set(node.expressID, record(node.expressID, container)) }
		} else if (node.children?.length) {
			// Un nodo sin geometría con hijos (planta, edificio…) pasa a ser el contenedor de lo que cuelga de él
			current = keyByName ? node.name : node.expressID
			containerNames.set(current, node.name)
		}
		for (const child of node.children ?? []) { walk(child, current) }
	}
	if (tree) { walk(tree, -1) }
	for (const id of ids) {
		if (!records.has(id)) { records.set(id, record(id, -1)) }
	}
	return { records, containerNames }
}

// `tree` es el árbol espacial; si el modelo es una federación, su raíz tiene un hijo por archivo.
export function buildVisibilityIndex(model, tree, ids) {
	const members = model.members()
	const federated = members.length > 1
	const records = new Map()
	const containerNames = new Map([[-1, '']])
	members.forEach((member, index) => {
		const own = new Set([...ids].filter((id) => model.of ? model.of(id) === member : true))
		const memberTree = federated ? tree?.children?.[index] : tree
		const result = indexModel(member, memberTree, own, federated)
		for (const [id, r] of result.records) { records.set(id, r) }
		for (const [key, name] of result.containerNames) { containerNames.set(key, name) }
	})

	const lists = { container: new Map(), type: new Map(), system: new Map(), file: new Map() }
	const add = (category, key, name) => {
		const entry = lists[category].get(key) ?? { key, name, count: 0 }
		entry.count++
		lists[category].set(key, entry)
	}
	for (const r of records.values()) {
		add('container', r.container, containerNames.get(r.container) ?? '')
		add('type', r.type, r.type)
		add('system', r.system, r.system)
		add('file', r.file, r.file)
	}
	const sorted = (map) => [...map.values()].sort((a, b) => {
		// "sin sistema / sin planta" (nombre vacío) al final
		if (!a.name !== !b.name) { return a.name ? -1 : 1 }
		return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
	})
	return {
		records,
		federated,
		lists: {
			container: sorted(lists.container),
			type: sorted(lists.type),
			system: sorted(lists.system),
			file: sorted(lists.file),
		},
	}
}

const CLASS_LABELS = {
	es: {
		FlowSegment: 'Tramos', FlowFitting: 'Accesorios', FlowTerminal: 'Terminales',
		FlowController: 'Control', FlowMovingDevice: 'Impulsión',
		FlowStorageDevice: 'Depósitos y acumuladores', FlowTreatmentDevice: 'Tratamiento y filtros', FlowMeter: 'Contadores',
		FlowInstrument: 'Instrumentos', EnergyConversionDevice: 'Equipos de conversión de energía', DistributionChamberElement: 'Arquetas y registros',
		DuctSegment: 'Conductos', PipeSegment: 'Tuberías', PipeFitting: 'Accesorios de tubería', DuctFitting: 'Accesorios de conducto',
		CableSegment: 'Cables', CableCarrierSegment: 'Bandejas y canalizaciones', CableCarrierFitting: 'Accesorios de bandeja',
		AirTerminal: 'Rejillas y difusores', Damper: 'Compuertas', Valve: 'Válvulas', Pump: 'Bombas', Fan: 'Ventiladores',
		LightFixture: 'Luminarias', ElectricDistributionBoard: 'Cuadros eléctricos', ElectricAppliance: 'Aparatos eléctricos',
		ElectricMotor: 'Motores', ProtectiveDevice: 'Protecciones', Sensor: 'Sensores', Alarm: 'Alarmas', Actuator: 'Actuadores',
		Wall: 'Muros', Slab: 'Forjados', Column: 'Pilares', Beam: 'Vigas', Door: 'Puertas', Window: 'Ventanas', Covering: 'Revestimientos',
		Roof: 'Cubiertas', Stair: 'Escaleras', Space: 'Espacios', BuildingElementProxy: 'Elementos genéricos', Furnishing: 'Mobiliario',
	},
	gl: {
		FlowSegment: 'Tramos', FlowFitting: 'Accesorios', FlowTerminal: 'Terminais',
		FlowController: 'Control', FlowMovingDevice: 'Impulsión',
		FlowStorageDevice: 'Depósitos e acumuladores', FlowTreatmentDevice: 'Tratamento e filtros', FlowMeter: 'Contadores',
		FlowInstrument: 'Instrumentos', EnergyConversionDevice: 'Equipos de conversión de enerxía', DistributionChamberElement: 'Arquetas e rexistros',
		DuctSegment: 'Condutos', PipeSegment: 'Tubaxes', PipeFitting: 'Accesorios de tubaxe', DuctFitting: 'Accesorios de conduto',
		CableSegment: 'Cables', CableCarrierSegment: 'Bandexas e canalizacións', CableCarrierFitting: 'Accesorios de bandexa',
		AirTerminal: 'Reixas e difusores', Damper: 'Comportas', Valve: 'Válvulas', Pump: 'Bombas', Fan: 'Ventiladores',
		LightFixture: 'Luminarias', ElectricDistributionBoard: 'Cadros eléctricos', ElectricAppliance: 'Aparellos eléctricos',
		ElectricMotor: 'Motores', ProtectiveDevice: 'Proteccións', Sensor: 'Sensores', Alarm: 'Alarmas', Actuator: 'Actuadores',
		Wall: 'Muros', Slab: 'Forxados', Column: 'Pilares', Beam: 'Vigas', Door: 'Portas', Window: 'Ventás', Covering: 'Revestimentos',
		Roof: 'Cubertas', Stair: 'Escaleiras', Space: 'Espazos', BuildingElementProxy: 'Elementos xenéricos', Furnishing: 'Mobiliario',
	},
}

export function classLabel(name) {
	const lang = (document.documentElement.lang || 'en').toLowerCase().split(/[-_]/)[0]
	return CLASS_LABELS[lang]?.[name] ?? name.replace(/([a-z])([A-Z])/g, '$1 $2')
}
