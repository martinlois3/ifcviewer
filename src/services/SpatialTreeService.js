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

		const buildChildren = (node) => {
			for (const childID of childrenMap.get(node.expressID) ?? []) {
				const childNode = this.createNode(this.model.getLine(childID))
				node.children.push(childNode)
				buildChildren(childNode)
			}
			for (const elementID of containedMap.get(node.expressID) ?? []) {
				const entity = this.model.getLine(elementID)
				if (!entity) { continue }
				node.children.push(this.createNode(entity))
			}
		}
		buildChildren(root)
		return root
	}
}
