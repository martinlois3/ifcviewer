import {
	IFCPROJECT,
	IFCRELAGGREGATES,
	IFCRELCONTAINEDINSPATIALSTRUCTURE,
} from 'web-ifc'

export default class SpatialTreeService {

	constructor(model) {
		this.model = model
	}

	createNode(entity) {
		return {
			expressID: entity.expressID,
			type: entity.type,
			name: entity.Name?.value ?? entity.type,
			children: [],
		}
	}

	// parentExpressID -> [childExpressIDs], leyendo solo las referencias
	buildMap(relationType, parentKey, childrenKey) {
		const map = new Map()
		const ids = this.model.api.GetLineIDsWithType(this.model.modelID, relationType)
		for (let i = 0; i < ids.size(); i++) {
			const relation = this.model.getLine(ids.get(i))
			const parentID = relation[parentKey]?.value
			if (!parentID) { continue }
			const children = map.get(parentID) ?? []
			for (const ref of relation[childrenKey] ?? []) {
				children.push(ref.value)
			}
			map.set(parentID, children)
		}
		return map
	}

	build() {
		const projectIDs = this.model.api.GetLineIDsWithType(
			this.model.modelID,
			IFCPROJECT,
		)
		if (projectIDs.size() === 0) { return null }

		const root = this.createNode(this.model.getLine(projectIDs.get(0)))
		const childrenMap = this.buildMap(IFCRELAGGREGATES, 'RelatingObject', 'RelatedObjects')
		const containedMap = this.buildMap(IFCRELCONTAINEDINSPATIALSTRUCTURE, 'RelatingStructure', 'RelatedElements')

		// Orden alfabético "natural" (CI0-R.2 antes que CI0-R.10); los sin nombre, al final
		const lang = (document.documentElement.lang || undefined)
		const collator = new Intl.Collator(lang, { numeric: true, sensitivity: 'base' })
		const byName = (a, b) => {
			if (!a.name !== !b.name) { return a.name ? -1 : 1 }
			return collator.compare(String(a.name), String(b.name)) || a.expressID - b.expressID
		}

		const buildChildren = (node) => {
			for (const childID of childrenMap.get(node.expressID) ?? []) {
				const childNode = this.createNode(this.model.getLine(childID))
				node.children.push(childNode)
				buildChildren(childNode)
			}
			// La estructura (edificio, plantas…) conserva el orden del modelo, que suele ser el de las
			// cotas; los elementos contenidos se ordenan por nombre.
			const elements = []
			for (const elementID of containedMap.get(node.expressID) ?? []) {
				const entity = this.model.getLine(elementID)
				if (!entity) { continue }
				const element = this.createNode(entity)
				if (typeof element.name !== 'string') { element.name = '' }
				elements.push(element)
			}
			node.children.push(...elements.sort(byName))
		}
		buildChildren(root)
		return root
	}
}
