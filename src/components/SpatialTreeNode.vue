<template>
        <div v-if="shown" class="tree-node">
                <div
                        class="tree-label"
                        :class="{ selected: isSelected }"
                        @click="selectNode"
                        @dblclick="toggle"
                >
                        <span
                                v-if="hasChildren"
                                class="tree-arrow"
                                :class="{ expanded: isExpanded }"
                                @click.stop="toggle" />
                        <span v-else class="tree-dot" />
                        {{ node.name }}
                </div>

                <div
                        v-if="isExpanded && hasChildren"
                        class="tree-children"
                >
                        <SpatialTreeNode
                                v-for="child in node.children"
                                :key="child.expressID"
                                :node="child"
                                :selected-node="selectedNode"
                                :visible-ids="visibleIds"
                                @node-selected="$emit('node-selected', $event)"
                        />
                </div>
        </div>
</template>

<script>
export default {
        name: 'SpatialTreeNode',
        props: {
                node: {
                        type: Object,
                        required: true,
                },
                selectedNode: {
                        type: Object,
                        default: null,
                },
                // Con una búsqueda activa: ids de los nodos que se muestran (null = sin búsqueda)
                visibleIds: {
                        type: Set,
                        default: null,
                },
        },

        data() {
                return { expanded: false }
        },

        computed: {
                shown() {
                        return !this.visibleIds || this.visibleIds.has(this.node.expressID)
                },
                isExpanded() {
                        return this.visibleIds ? true : this.expanded
                },
                hasChildren() {
                        return this.node.children?.length > 0
                },
                isSelected() {
                        return (
                                this.selectedNode &&
                                this.selectedNode.expressID === this.node.expressID
                        )
                },
        },

        methods: {
                toggle() {
                        if (!this.hasChildren || this.visibleIds) { return }
                        this.expanded = !this.expanded
                },

                selectNode() {
                        this.$emit(
                                'node-selected',
                                this.node,
                        )
                },
        },
}
</script>

<style scoped>
.tree-label {
        cursor: pointer;
        /* Los nombres largos se parten en varias líneas: así el resalte de la selección abarca todo el texto */
        white-space: normal;
        overflow-wrap: anywhere;
        line-height: 1.3;
        display: flex;
        align-items: flex-start;
        gap: 6px;
        padding: 3px 4px;
}
.tree-arrow,
.tree-dot {
        flex: none;
        margin-top: 1px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 16px;
        height: 16px;
}
/* Flecha dibujada con CSS: el carácter ▶ se pinta como emoji azul en Windows */
.tree-arrow::before {
        content: '';
        width: 6px;
        height: 6px;
        border: solid currentColor;
        border-width: 0 1.5px 1.5px 0;
        opacity: .75;
        transform: rotate(-45deg);
        transition: transform .12s;
}
.tree-arrow.expanded::before {
        transform: rotate(45deg);
}
.tree-dot::before {
        content: '';
        width: 4px;
        height: 4px;
        border-radius: 50%;
        background: currentColor;
        opacity: .5;
}
.tree-children {
        padding-left: 1rem;
}
/* Selected tree node */
.tree-label.selected {
        background: var(--ifc-accent);
        color: var(--ifc-accent-text);
        border-radius: 4px;
}
</style>