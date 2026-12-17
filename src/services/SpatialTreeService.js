import { IFCPROJECT,
        IFCRELAGGREGATES,
        IFCRELCONTAINEDINSPATIALSTRUCTURE
 } from 'web-ifc'

export default class SpatialTreeService {

        constructor(model) {
                this.model = model
        }

        // Creates a generic tree node
        createNode(entity) {
                console.log(
                        'CREATE NODE',
                        entity.expressID,
                        entity.type,
                        entity.Name?.value,
                )
                return {
                        expressID: entity.expressID,
                        type: entity.type,
                        name: entity.Name?.value ?? entity.type,
                        children: [],
                }
        }

        build() {
                
                // Find IFC project root
                const projectIDs = this.model.api.GetLineIDsWithType(
                        this.model.modelID,
                        IFCPROJECT,
                )
                if (projectIDs.size() === 0) { return null }
                
                const project = this.model.getProperties( projectIDs.get(0) )
                const root = this.createNode(project)

                // Build lookup table:
                // parentExpressID -> childExpressIDs
                const childrenMap = new Map()
                // Storey -> contained IFC elements
                const containedMap = new Map()
                const relations = this.model.api.GetLineIDsWithType(
                        this.model.modelID,
                        IFCRELAGGREGATES,
                )
                for (let i = 0; i < relations.size(); i++) {
                        const relation = this.model.getProperties(relations.get(i))
                        const parentID = relation.RelatingObject.expressID
                        const childIDs = relation.RelatedObjects.map(child => child.expressID)
                        childrenMap.set(parentID, childIDs)
                }
                
                // Build lookup table:
                // spatialStructureExpressID -> containedElements
                const containedRelations = this.model.api.GetLineIDsWithType( this.model.modelID, IFCRELCONTAINEDINSPATIALSTRUCTURE )
                for (let i = 0; i < containedRelations.size(); i++) {
                        const relation = this.model.getProperties( containedRelations.get(i) )
                        console.log('CONTAINED RELATION',relation)
                        const structureID = relation.RelatingStructure?.expressID
                        if (!structureID) { continue }

                const elementIDs = relation.RelatedElements.map(
                                element => {
                                        const entity = this.model.getProperties(element.expressID)
                                        console.log(
                                                'RELATED ELEMENT',
                                                element.expressID,
                                                entity?.type,
                                                entity?.Name?.value,
                                        )
                                        return element.expressID
                                },
                        )
                        containedMap.set(
                                structureID,
                                elementIDs,
                        )
                }

                // Recursively expand hierarchy
                const buildChildren = (node) => {
                        const childIDs = childrenMap.get(node.expressID) ?? []
                        for (const childID of childIDs) {
                                const entity = this.model.getProperties(childID)
                                const childNode = this.createNode(entity)
                                node.children.push(childNode)
                                buildChildren(childNode)
                                const properties =
                                        this.model.getProperties(
                                                childID,
                                        )
                                console.log(
                                        'TREE BUILD',
                                        childID,
                                        properties.type,
                                        properties.Name?.value,
                                )
                        }
                        // Attach contained IFC elements
                        const containedIDs = containedMap.get(node.expressID) ?? []
                        for (const elementID of containedIDs) {
                                const entity = this.model.getProperties(elementID)
                                if (!entity) { continue }
                                console.log('CONTAINED', entity.expressID, entity.type, entity.Name?.value)
                                node.children.push(this.createNode(entity))
                        }
                }
                buildChildren(root)
                return root
        }
}