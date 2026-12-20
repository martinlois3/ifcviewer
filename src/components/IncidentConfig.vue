<template>
	<div class="ifcviewer-modal" role="dialog" :aria-label="t('incListsTitle')" @click.self="$emit('close')">
		<div class="ifcviewer-modal-card deck-card">
			<h3>{{ t('incListsTitle') }}</h3>
			<section v-for="section in sections" :key="section.name" class="inc-config-section">
				<div class="inc-config-title">
					{{ t(section.title) }}
				</div>
				<div v-for="(item, i) in draft[section.name]" :key="item.id" class="inc-config-row">
					<input v-model="item.label" type="text" :aria-label="t(section.title)">
					<label v-if="section.done" class="inc-config-done" :title="t('incDoneCol')">
						<input v-model="item.done" type="checkbox"> {{ t('incDoneShort') }}
					</label>
					<button type="button" :disabled="draft[section.name].length <= 1" :aria-label="t('delete')" @click="draft[section.name].splice(i, 1)">
						×
					</button>
				</div>
				<button type="button" class="inc-config-add" @click="add(section)">
					+ {{ t('incAdd') }}
				</button>
			</section>
			<section class="inc-config-section">
				<div class="inc-config-title">
					{{ t('incLabels') }}
				</div>
				<textarea v-model="labelsText" class="comment-text" rows="2" :placeholder="t('incLabelsHint')" />
			</section>
			<div class="tool-actions">
				<button type="button" class="deck-primary" @click="save">
					{{ t('save') }}
				</button>
				<button type="button" @click="restore">
					{{ t('incRestore') }}
				</button>
				<button type="button" @click="$emit('close')">
					{{ t('cancel') }}
				</button>
			</div>
		</div>
	</div>
</template>

<script>
import { t } from '../i18n'
import { newItemId, storableConfig } from '../services/IncidentModel'

export default {
	name: 'IncidentConfig',
	props: {
		config: { type: Object, required: true },
	},
	data() {
		return {
			draft: JSON.parse(JSON.stringify(this.config)),
			labelsText: (this.config.labels || []).join('\n'),
			sections: [
				{ name: 'statuses', title: 'incStatus', prefix: 'st', done: true },
				{ name: 'types', title: 'incType', prefix: 'ty', done: false },
				{ name: 'priorities', title: 'incPriority', prefix: 'pr', done: false },
			],
		}
	},
	methods: {
		t,
		add(section) {
			this.draft[section.name].push({ id: newItemId(section.prefix), label: '', ...(section.done ? { done: false } : {}) })
		},
		restore() {
			// null = valores por defecto (se vuelven a traducir según el idioma)
			this.$emit('save', null)
		},
		save() {
			this.$emit('save', storableConfig({ ...this.draft, labels: this.labelsText.split(/[\n,]/) }))
		},
	},
}
</script>

<style>
.ifcviewer-layout .inc-config-section { margin: 10px 0; }
.ifcviewer-layout .inc-config-title { font-size: .8em; font-weight: 600; text-transform: uppercase; opacity: .75; margin-bottom: 4px; }
.ifcviewer-layout .inc-config-row { display: flex; gap: 6px; align-items: center; margin: 4px 0; }
.ifcviewer-layout .inc-config-row > input[type="text"] { flex: 1; min-width: 0; }
.ifcviewer-layout .inc-config-done { font-size: .8em; white-space: nowrap; display: flex; gap: 3px; align-items: center; }
.ifcviewer-layout .inc-config-add { margin-top: 2px; }
</style>
