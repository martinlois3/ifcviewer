<template>
        <div class="tree-node">
                <div
                        class="tree-label"
                        :class="{ selected: isSelected }"
                        @click="selectNode"
                        @dblclick="toggle"
                >
                        <span v-if="hasChildren" class="tree-arrow" @click.stop="toggle">
                                {{ expanded ? '▼' : '▶' }}
                        </span>
                        <span v-else>
                                •
                        </span>
                        {{ node.name }}
                </div>

                <div
                        v-if="expanded && hasChildren"
                        class="tree-children"
                >
                        <SpatialTreeNode
                                v-for="child in node.children"
                                :key="child.expressID"
                                :node="child"
                                :selected-node="selectedNode"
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
        },

        data() {
                return { expanded: true }
        },

        computed: {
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
                        if (!this.hasChildren) { return }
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
        white-space: nowrap;
}
.tree-arrow {
        display: inline-block;
        min-width: 1.4em;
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