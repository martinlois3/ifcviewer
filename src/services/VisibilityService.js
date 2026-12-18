import { IFCRELASSIGNSTOGROUP } from 'web-ifc'

// Índice para los filtros de visibilidad: para cada elemento con geometría se guarda
// su contenedor espacial (planta…), su clase IFC y su sistema (IfcSystem / grupo).
// `tree` es el árbol espacial de SpatialTreeService; `ids` los elementos que tienen mallas.
export function buildVisibilityIndex(model, tree, ids) {
	const api = model.api
	const modelID = model.modelID

	const systemOf = new Map()
	try {
		const rels = api.GetLineIDsWithType(modelID, IFCRELASSIGNSTOGROUP)
		for (let i = 0; i < rels.size(); i++) {
			const rel = model.getLine(rels.get(i))
			const groupID = rel?.RelatingGroup?.value
			const group = groupID ? model.getLine(groupID) : null
			const name = group?.Name?.value
			if (!name) { continue }
			for (const ref of rel.RelatedObjects ?? []) {
				if (!systemOf.has(ref.value)) { systemOf.set(ref.value, name) }
			}
		}
	} catch (error) {
		console.warn('ifcviewer: no se pudieron leer los sistemas', error)
	}

	const records = new Map()
	const containerNames = new Map([[-1, '']])
	const typeName = (id) => {
		const name = api.GetNameFromTypeCode(api.GetLineType(modelID, id)) ?? ''
		return name.replace(/^Ifc/, '')
	}
	const record = (id, container) => ({ container, type: typeName(id), system: systemOf.get(id) ?? '' })

	const walk = (node, container) => {
		let current = container
		if (ids.has(node.expressID)) {
			if (!records.has(node.expressID)) { records.set(node.expressID, record(node.expressID, container)) }
		} else if (node.children?.length) {
			// Un nodo sin geometría con hijos (planta, edificio…) pasa a ser el contenedor de lo que cuelga de él
			current = node.expressID
			containerNames.set(current, node.name)
		}
		for (const child of node.children ?? []) { walk(child, current) }
	}
	if (tree) { walk(tree, -1) }
	for (const id of ids) {
		if (!records.has(id)) { records.set(id, record(id, -1)) }
	}

	const lists = { container: new Map(), type: new Map(), system: new Map() }
	const add = (category, key, name) => {
		const entry = lists[category].get(key) ?? { key, name, count: 0 }
		entry.count++
		lists[category].set(key, entry)
	}
	for (const r of records.values()) {
		add('container', r.container, containerNames.get(r.container) ?? '')
		add('type', r.type, r.type)
		add('system', r.system, r.system)
	}
	const sorted = (map) => [...map.values()].sort((a, b) => {
		// "sin sistema / sin planta" (nombre vacío) al final
		if (!a.name !== !b.name) { return a.name ? -1 : 1 }
		return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
	})
	return {
		records,
		lists: {
			container: sorted(lists.container),
			type: sorted(lists.type),
			system: sorted(lists.system),
		},
	}
}

// Nombres legibles de las clases IFC más habituales (es, gl); en inglés y para el resto de clases
// se muestra el nombre IFC separado en palabras.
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
