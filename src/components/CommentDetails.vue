<template>
	<div class="inc-details">
		<label class="inc-field">
			<span>{{ t('incStatus') }}</span>
			<select :value="status" :disabled="!canEdit || saving" @change="$emit('update', { status: $event.target.value })">
				<option v-for="s in config.statuses" :key="s.id" :value="s.id">{{ s.label }}</option>
			</select>
		</label>
		<label class="inc-field">
			<span>{{ t('incPriority') }}</span>
			<select :value="comment.priority || ''" :disabled="!canEdit || saving" @change="$emit('update', { priority: $event.target.value })">
				<option value="">{{ t('incNoPriority') }}</option>
				<option v-for="p in config.priorities" :key="p.id" :value="p.id">{{ p.label }}</option>
			</select>
		</label>
		<label class="inc-field">
			<span>{{ t('incType') }}</span>
			<select :value="type" :disabled="!canEdit || saving" @change="$emit('update', { type: $event.target.value })">
				<option v-for="ty in config.types" :key="ty.id" :value="ty.id">{{ ty.label }}</option>
			</select>
		</label>
		<label class="inc-field">
			<span>{{ t('incAssigned') }}</span>
			<input
				v-model="assignee"
				type="text"
				list="inc-users"
				:disabled="!canEdit || saving"
				:placeholder="t('incAssignSearch')"
				@input="onAssigneeInput"
				@change="commitAssignee">
			<datalist id="inc-users">
				<option v-for="u in users" :key="u.id" :value="u.name" />
			</datalist>
		</label>
		<label class="inc-field">
			<span>{{ t('incDue') }}</span>
			<input :value="comment.dueDate || ''" type="date" :disabled="!canEdit || saving" @change="$emit('update', { dueDate: $event.target.value })">
		</label>
		<label class="inc-field">
			<span>{{ t('incLabels') }}</span>
			<input
				v-model="labelsText"
				type="text"
				list="inc-labels"
				:disabled="!canEdit || saving"
				:placeholder="t('incLabelsHint')"
				@change="commitLabels">
			<datalist id="inc-labels">
				<option v-for="l in config.labels" :key="l" :value="l" />
			</datalist>
		</label>
		<div class="inc-replies">
			<div class="inc-replies-title">
				{{ t('incReplies') }} ({{ replies.length }})
			</div>
			<div v-for="r in replies" :key="r.id" class="inc-reply">
				<div class="comment-meta">
					{{ r.author }} · {{ formatDate(r.created) }}
				</div>
				<p class="comment-content">
					{{ r.text }}
				</p>
			</div>
			<template v-if="canEdit">
				<textarea
					v-model="replyText"
					class="comment-text"
					rows="2"
					:placeholder="t('incReplyPlaceholder')"
					@keydown.ctrl.enter="sendReply" />
				<div class="tool-actions">
					<button type="button" :disabled="!replyText.trim() || saving" @click="sendReply">
						{{ t('incReply') }}
					</button>
				</div>
			</template>
		</div>
	</div>
</template>

<script>
import { t } from '../i18n'
import { searchUsers, statusOf, typeOf } from '../services/IncidentModel'

export default {
	name: 'CommentDetails',
	props: {
		comment: { type: Object, required: true },
		config: { type: Object, required: true },
		canEdit: { type: Boolean, default: false },
		saving: { type: Boolean, default: false },
	},
	data() {
		return {
			assignee: this.comment.assignedName || this.comment.assignedTo || '',
			labelsText: (this.comment.labels || []).join(', '),
			replyText: '',
			users: [],
			timer: null,
		}
	},
	computed: {
		status() { return statusOf(this.comment) },
		type() { return typeOf(this.comment) },
		replies() { return this.comment.replies || [] },
	},
	beforeDestroy() {
		clearTimeout(this.timer)
	},
	methods: {
		t,
		formatDate(iso) {
			try { return new Date(iso).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' }) } catch { return iso }
		},
		onAssigneeInput() {
			clearTimeout(this.timer)
			this.timer = setTimeout(async () => {
				try { this.users = await searchUsers(this.assignee) } catch { this.users = [] }
			}, 250)
		},
		commitAssignee() {
			const typed = this.assignee.trim()
			if (!typed) { this.$emit('update', { assignedTo: '', assignedName: '' }); return }
			const user = this.users.find((u) => u.name === typed || u.id === typed)
			// Si no coincide con un usuario de Nextcloud se guarda tal cual (p. ej. un correo de otra empresa)
			this.$emit('update', { assignedTo: user ? user.id : typed, assignedName: user ? user.name : typed })
		},
		commitLabels() {
			const labels = [...new Set(this.labelsText.split(',').map((l) => l.trim()).filter(Boolean))]
			this.$emit('update', { labels })
		},
		sendReply() {
			const text = this.replyText.trim()
			if (!text) { return }
			this.$emit('reply', text)
			this.replyText = ''
		},
	},
}
</script>

<style>
.ifcviewer-layout .inc-details { margin-top: 6px; padding-top: 6px; border-top: 1px solid var(--ifc-border); }
.ifcviewer-layout .inc-field { display: block; margin: 6px 0; }
.ifcviewer-layout .inc-field span { display: block; font-size: .8em; opacity: .75; margin-bottom: 2px; }
.ifcviewer-layout .inc-field select, .ifcviewer-layout .inc-field input { width: 100%; box-sizing: border-box; }
.ifcviewer-layout .inc-replies { margin-top: 8px; }
.ifcviewer-layout .inc-replies-title { font-size: .8em; font-weight: 600; text-transform: uppercase; opacity: .75; margin-bottom: 4px; }
.ifcviewer-layout .inc-reply { margin: 4px 0; padding: 4px 6px; border-left: 2px solid var(--ifc-accent); }
</style>
