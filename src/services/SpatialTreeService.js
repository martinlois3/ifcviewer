import { IFCPROJECT,
        IFCRELAGGREGATES,
        IFCRELCONTAINEDINSPATIALSTRUCTURE
 } from 'web-ifc'

export default class SpatialTreeService {

        constructor(model) {
                this.model = model
        }

        build() {

                const relations =
                        this.model.api.GetLineIDsWithType(
                                this.model.modelID,
                                IFCRELAGGREGATES,
                        )

                console.log(
                        'RelAggregates:',
                        relations.size(),
                )

                const containedRelations =
                        this.model.api.GetLineIDsWithType(
                                this.model.modelID,
                                IFCRELCONTAINEDINSPATIALSTRUCTURE,
                        )

                console.log(
                        'RelContained:',
                        containedRelations.size(),
                )

                for (
                        let i = 0;
                        i < relations.size();
                        i++
                ) {

                        const id = relations.get(i)

                        const relation =
                                this.model.getProperties(id)

                        console.log('RELATION', relation.expressID)

                        console.log(
                                'PARENT',
                                relation.RelatingObject,
                        )

                        console.log('CHILDREN')

                        for (const child of relation.RelatedObjects) {

                                console.log(
                                        child.expressID,
                                        child.type,
                                        child.Name?.value
                                )
                        }
                }
                for (
                        let i = 0;
                        i < Math.min(3, containedRelations.size());
                        i++
                ) {

                        const relationId =
                                containedRelations.get(i)

                        const relation =
                                this.model.getProperties(
                                        relationId
                                )

                        console.log(
                                'SPATIAL RELATION',
                                relationId
                        )

                        console.log(
                                relation.RelatingStructure
                        )

                        for (
                                let j = 0;
                                j < Math.min(
                                        10,
                                        relation.RelatedElements.length
                                );
                                j++
                        ) {

                                const element =
                                        relation.RelatedElements[j]

                                const properties =
                                        this.model.getProperties(
                                                element.expressID
                                        )

                                console.log(
                                        properties.expressID,
                                        properties.type,
                                        properties.Name?.value
                                )
                        }
                }
        }
}
