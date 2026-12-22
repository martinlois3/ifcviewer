<template>
	<div class="ifcviewer-layout" :class="'theme-' + theme">
		<div ref="viewerContainer" class="ifcviewer-root" />

		<template v-if="spatialTree">
			<section class="dropdown dropdown-tree" :class="{ open: treeOpen }">
				<button
					type="button"
					class="dropdown-toggle"
					:aria-expanded="String(treeOpen)"
					@click="toggleTree">
					<span>{{ t('structure') }}</span>
					<span class="chevron" aria-hidden="true" />
				</button>
				<div v-show="treeOpen" class="dropdown-body">
					<input
						v-model="treeQuery"
						type="search"
						class="tree-search"
						:placeholder="t('searchTree')"
						:aria-label="t('searchTree')">
					<p v-if="treeMatches && treeMatches.size === 0" class="empty">
						{{ t('noMatches') }}
					</p>
					<SpatialTreeNode
						:node="spatialTree"
						:selected-node="selectedTreeNode"
						:visible-ids="treeMatches"
						@node-selected="onTreeNodeSelected" />
				</div>
			</section>

			<section class="dropdown dropdown-props" :class="{ open: propsOpen }">
				<button
					type="button"
					class="dropdown-toggle"
					:aria-expanded="String(propsOpen)"
					@click="toggleProps">
					<span>{{ t('properties') }}</span>
					<span class="chevron" aria-hidden="true" />
				</button>
				<div v-show="propsOpen" class="dropdown-body">
					<div v-if="propertyView">
						<p class="discipline">
							{{ propertyView.discipline }} · {{ propertyView.className }}
						</p>
						<div class="export-row">
							<span>{{ t('export') }}:</span>
							<button type="button" @click="exportSelection()">
								{{ t('exportCsv') }}
							</button>
						</div>
						<template v-for="group in propertyView.groups">
							<h4 :key="group.title">
								{{ group.title }}
							</h4>
							<dl :key="group.title + '-dl'">
								<template v-for="row in group.rows">
									<dt :key="row.label + '-k'">
										{{ row.label }}
									</dt>
									<dd :key="row.label + '-v'">
										{{ row.value }}
									</dd>
								</template>
							</dl>
						</template>
						<details v-if="propertyView.others.length" class="others">
							<summary>{{ t('allProperties') }}</summary>
							<details v-for="set in propertyView.others" :key="set.name" class="pset">
								<summary>{{ set.name }}</summary>
								<dl>
									<template v-for="row in set.rows">
										<dt :key="row.label + '-k'">
											{{ row.label }}
										</dt>
										<dd :key="row.label + '-v'">
											{{ row.value }}
										</dd>
									</template>
								</dl>
							</details>
						</details>
					</div>
					<p v-else class="empty">
						{{ t('selectElement') }}
					</p>
				</div>
			</section>

			<section class="dropdown dropdown-vis" :class="{ open: visOpen }">
				<button
					type="button"
					class="dropdown-toggle"
					:aria-expanded="String(visOpen)"
					@click="toggleVis">
					<span>{{ t('visibility') }}<span v-if="visActive" class="vis-dot" aria-hidden="true" /></span>
					<span class="chevron" aria-hidden="true" />
				</button>
				<div v-show="visOpen" class="dropdown-body">
					<div class="vis-actions">
						<button type="button" :disabled="!hasSelection" @click="hideSelection">
							{{ t('hideSelection') }}
						</button>
						<button type="button" :disabled="!hasSelection" @click="isolateSelection">
							{{ t('isolateSelection') }}
						</button>
						<button type="button" :disabled="!visActive" @click="showAll">
							{{ t('showAll') }}
						</button>
					</div>
					<label class="vis-ghost">
						<input v-model="ghost" type="checkbox" @change="applyVisibility">
						{{ t('ghostOthers') }}
					</label>
					<div class="vis-tabs" role="tablist">
						<button
							v-for="tab in visTabsShown"
							:key="tab.id"
							type="button"
							role="tab"
							:aria-selected="String(visTab === tab.id)"
							:class="{ active: visTab === tab.id }"
							@click="visTab = tab.id">
							{{ t(tab.label) }}
						</button>
					</div>
					<div class="vis-bulk">
						<button type="button" @click="setAllKeys(visTab, true)">
							{{ t('all') }}
						</button>
						<button type="button" @click="setAllKeys(visTab, false)">
							{{ t('none') }}
						</button>
					</div>
					<ul class="vis-list">
						<li v-for="item in visLists[visTab]" :key="visTab + '-' + item.key">
							<label>
								<input
									type="checkbox"
									:checked="!isKeyHidden(visTab, item.key)"
									@change="toggleKey(visTab, item.key)">
								<span class="vis-name">{{ visName(visTab, item) }}</span>
								<span class="vis-count">{{ item.count }}</span>
							</label>
							<button type="button" class="vis-only" @click="onlyKey(visTab, item.key)">
								{{ t('only') }}
							</button>
						</li>
					</ul>
					<div class="export-row export-visible">
						<span>{{ t('exportVisible') }}:</span>
						<button type="button" :disabled="!!exporting" @click="exportVisible()">
							{{ t('exportCsv') }}
						</button>
					</div>
				</div>
			</section>

			<section v-if="federated && !isPublicLink" class="dropdown dropdown-file" :class="{ open: fileOpen }">
				<button
					type="button"
					class="dropdown-toggle"
					:aria-expanded="String(fileOpen)"
					@click="fileOpen = !fileOpen">
					<span>{{ t('fileMenu') }}</span>
					<span class="chevron" aria-hidden="true" />
				</button>
				<div v-show="fileOpen" class="dropdown-body">
					<template v-if="!unifyResult">
						<button type="button" class="file-item" :disabled="unifying" @click="unifyFederation">
							{{ unifying ? t('unifying') : t('unifySave') }}
						</button>
						<p v-if="!unifying" class="hint">
							{{ t('unifyHint') }}
						</p>
						<p v-if="unifyError" class="file-error">
							{{ unifyError }}
						</p>
					</template>
					<div v-else class="file-result">
						<p class="file-done-title">
							<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
								<circle cx="12" cy="12" r="9" />
								<path d="M7.8 12.4l3 3 5.4-6" />
							</svg>
							{{ t('unifyDone') }}
						</p>
						<p class="file-done-name">
							{{ unifyResult.name }}
						</p>
						<button v-if="canOpenViewer" type="button" class="file-item file-item-done" @click="openUnified">
							{{ t('unifyOpen') }}
						</button>
						<template v-if="unifyResult.warnings.length">
							<p class="file-warn-title">
								{{ t('unifyWarnings') }} ({{ unifyResult.warnings.length }}):
							</p>
							<ul class="file-warnings">
								<li v-for="(warning, index) in unifyResult.warnings" :key="index">
									{{ warning.message }}
								</li>
							</ul>
						</template>
						<button type="button" class="file-link" @click="unifyResult = null">
							{{ t('unifyAgain') }}
						</button>
					</div>
				</div>
			</section>

			<section class="dropdown dropdown-views" :class="{ open: viewsOpen }">
				<button
					type="button"
					class="dropdown-toggle"
					:aria-expanded="String(viewsOpen)"
					@click="toggleViews">
					<span>{{ t('views') }}</span>
					<span class="chevron" aria-hidden="true" />
				</button>
				<div v-show="viewsOpen" class="dropdown-body">
					<div class="views-grid">
						<button
							v-for="view in views"
							:key="view.id"
							type="button"
							class="view-button"
							:title="t(view.title || view.label)"
							@click="goToView(view.id)">
							<svg
								viewBox="0 0 24 24"
								width="26"
								height="26"
								fill="none"
								stroke="currentColor"
								stroke-width="1.6"
								stroke-linecap="round"
								stroke-linejoin="round"
								aria-hidden="true"
								v-html="view.icon" />
							<span>{{ view.short || t(view.label) }}</span>
						</button>
					</div>
				</div>
			</section>
		</template>

		<div
			ref="compass"
			class="compass"
			role="button"
			tabindex="0"
			:title="t('northAlign')"
			:aria-label="t('northAlign')"
			@click="viewer && viewer.three.alignNorth()"
			@keydown.enter.prevent="viewer && viewer.three.alignNorth()">
			<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
				<circle class="compass-ring" cx="24" cy="24" r="22" />
				<g ref="compassNeedle" class="compass-needle">
					<path class="compass-north" d="M24 12 L29 26 L24 22.8 L19 26 Z" />
					<path class="compass-south" d="M24 40 L29 26 L24 22.8 L19 26 Z" />
				</g>
				<g ref="compassLabel">
					<text class="compass-label" x="24" y="9.4" text-anchor="middle">N</text>
				</g>
			</svg>
		</div>

		<button
			v-if="spatialTree"
			type="button"
			class="tool-button tool-measure"
			:class="{ active: activeTool === 'measure' }"
			:title="t('measure')"
			:aria-label="t('measure')"
			:aria-pressed="String(activeTool === 'measure')"
			@click="toggleTool('measure')">
			<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
				<path d="M3.5 16.5l13-13 4 4-13 13z" />
				<path d="M7 13l2 2M10 10l2 2M13 7l2 2" />
			</svg>
			<span v-if="measureCount > 0 || measuring" class="tool-dot" aria-hidden="true" />
		</button>
		<button
			v-if="spatialTree"
			type="button"
			class="tool-button tool-section"
			:class="{ active: activeTool === 'section' }"
			:title="t('section')"
			:aria-label="t('section')"
			:aria-pressed="String(activeTool === 'section')"
			@click="toggleTool('section')">
			<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
				<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
				<path d="M3 12h18" stroke-width="2.6" />
			</svg>
			<span v-if="section.enabled" class="tool-dot" aria-hidden="true" />
		</button>

		<button
			v-if="spatialTree && commentsEnabled"
			type="button"
			class="tool-button tool-comments"
			:class="{ active: activeTool === 'comments' }"
			:title="t('comments')"
			:aria-label="t('comments')"
			:aria-pressed="String(activeTool === 'comments')"
			@click="toggleTool('comments')">
			<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
				<path d="M4 5.5h16v10H12l-4.5 4v-4H4z" />
				<path d="M8 9.5h8M8 12.5h5" />
			</svg>
			<span v-if="openCommentsCount > 0" class="tool-dot" aria-hidden="true" />
		</button>

		<button
			v-if="spatialTree && !isPublicLink"
			type="button"
			class="tool-button tool-federation"
			:class="{ active: activeTool === 'federation' }"
			:title="t('federate')"
			:aria-label="t('federate')"
			:aria-pressed="String(activeTool === 'federation')"
			@click="toggleFederation">
			<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
				<path d="M12 3l8 4-8 4-8-4z" />
				<path d="M4 12l8 4 8-4" />
				<path d="M4 16.5l8 4 8-4" />
			</svg>
		</button>

		<button
			v-if="spatialTree && federated && !isPublicLink"
			type="button"
			class="tool-button tool-clashes"
			:class="{ active: activeTool === 'clashes' }"
			:title="t('clashes')"
			:aria-label="t('clashes')"
			:aria-pressed="String(activeTool === 'clashes')"
			@click="toggleTool('clashes')">
			<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
				<rect x="3" y="9" width="12" height="6" rx="1" transform="rotate(-30 9 12)" />
				<rect x="9" y="9" width="12" height="6" rx="1" transform="rotate(30 15 12)" />
			</svg>
			<span v-if="clashes.length > 0" class="tool-dot" aria-hidden="true" />
		</button>

		<section v-if="spatialTree && activeTool" class="tool-panel" :class="'tool-panel-' + activeTool">
			<template v-if="activeTool === 'measure'">
				<h3>{{ t('measure') }}</h3>
				<p class="tool-hint">
					{{ measurePending ? t('measureSecond') : t('measureHint') }}
				</p>
				<p class="tool-count">
					{{ t('measureCount') }}: {{ measureCount }}
				</p>
				<div class="tool-actions">
					<button type="button" :disabled="measureCount === 0 && !measurePending" @click="undoMeasurement">
						{{ t('undo') }}
					</button>
					<button type="button" :disabled="measureCount === 0 && !measurePending" @click="clearMeasurements">
						{{ t('clear') }}
					</button>
				</div>
			</template>
			<template v-else-if="activeTool === 'federation'">
				<h3>{{ t('federate') }}</h3>
				<p class="tool-hint">
					{{ t('federateHint') }}
				</p>
				<p v-if="fedLoading" class="tool-hint">
					{{ t('loading') }}
				</p>
				<ul v-else class="fed-list">
					<li v-for="file in fedFiles" :key="file">
						<label class="tool-check">
							<input v-model="fedSelected" type="checkbox" :value="file">
							<span class="vis-name">{{ file }}</span>
						</label>
					</li>
				</ul>
				<input v-model="fedName" class="comment-text fed-name" type="text" :placeholder="t('federateName')">
				<div class="tool-actions">
					<button type="button" :disabled="fedSelected.length < 2 || !fedName.trim() || fedSaving" @click="createFederation">
						{{ t('federateCreate') }}
					</button>
				</div>
				<p v-if="fedMessage" class="tool-hint" :class="{ 'comment-error': fedError }">
					{{ fedMessage }}
				</p>
				<div v-if="fedCreatedPath" class="tool-actions">
					<button type="button" @click="openFederation">
						{{ t('federateOpen') }}
					</button>
				</div>
			</template>
			<template v-else-if="activeTool === 'clashes'">
				<h3>{{ t('clashes') }}</h3>
				<p class="tool-hint">
					{{ t('clashHint') }}
				</p>
				<label class="clash-field">{{ t('clashFileA') }}
					<select v-model="clashA" :disabled="clashRunning">
						<option value="">{{ t('clashScopeAll') }}</option>
						<option v-for="m in fedMembers" :key="m.modelID" :value="m.modelID">{{ m.name }}</option>
					</select>
				</label>
				<label class="clash-field">{{ t('clashFileB') }}
					<select v-model="clashB" :disabled="clashRunning">
						<option value="">{{ t('clashScopeAll') }}</option>
						<option v-for="m in fedMembers" :key="m.modelID" :value="m.modelID">{{ m.name }}</option>
					</select>
				</label>
				<label class="clash-field">{{ t('clashTolerance') }}
					<input v-model.number="clashTol" type="number" min="0" step="1" :disabled="clashRunning">
				</label>
				<div class="tool-actions">
					<button v-if="!clashRunning" type="button" @click="runClashes">
						{{ t('clashRun') }}
					</button>
					<button v-else type="button" @click="stopClashes">
						{{ t('clashStop') }}
					</button>
					<button v-if="clashes.length > 0 && !clashRunning" type="button" @click="exportClashes">
						{{ t('clashExport') }}
					</button>
				</div>
				<div v-if="hasMarks" class="tool-actions">
					<button type="button" @click="togglePins">
						{{ pinsHidden ? t('pinsShow') : t('pinsHide') }}
					</button>
				</div>
				<p v-if="clashRunning" class="tool-hint">
					{{ t('clashAnalyzing') }}… {{ clashProgress }}
				</p>
				<p v-else-if="clashSummary" class="tool-hint">
					{{ clashSummary }}
				</p>
				<p v-if="clashError" class="tool-hint comment-error">
					{{ clashError }}
				</p>
				<ul class="comment-list clash-list">
					<li
						v-for="clash in clashes"
						:key="clash.id"
						:class="{ active: clash.id === activeClashId }">
						<button type="button" class="comment-open clash-open" @click="goToClash(clash)">
							<span class="comment-num clash-num">{{ clash.n }}</span>
						</button>
						<div class="comment-body">
							<div class="comment-element">
								<span class="clash-dot clash-dot-a" /> {{ clash.A.name || clash.A.type }} <span class="clash-file">· {{ clash.A.file }}</span>
							</div>
							<div class="comment-element">
								<span class="clash-dot clash-dot-b" /> {{ clash.B.name || clash.B.type }} <span class="clash-file">· {{ clash.B.file }}</span>
							</div>
							<div v-if="clashComment(clash)" class="clash-state" :class="{ resolved: clashComment(clash).resolved }">
								{{ clashComment(clash).resolved ? t('clashResolved') : t('clashCommented') }}
							</div>
							<div class="comment-meta">
								{{ clash.A.type }} × {{ clash.B.type }} · {{ t('clashOverlap') }} {{ Math.round(clash.overlap * 1000) }} mm
							</div>
							<div v-if="commentsEnabled && canEditComments" class="comment-actions">
								<button v-if="clashComment(clash)" type="button" @click="openClashComment(clash)">
									{{ t('clashViewComment') }}
								</button>
								<button v-else type="button" @click="commentClash(clash)">
									{{ t('clashComment') }}
								</button>
							</div>
						</div>
					</li>
				</ul>
			</template>
			<template v-else-if="activeTool === 'comments'">
				<h3>{{ t('comments') }}</h3>
				<template v-if="draft">
					<img v-if="draft.thumbnail" class="comment-thumb" :src="draft.thumbnail" alt="">
					<p v-if="draft.elementName" class="tool-hint">
						{{ draft.elementName }}
					</p>
					<input
						v-if="isPublicLink"
						v-model="visitorName"
						type="text"
						class="comment-text"
						maxlength="60"
						:placeholder="t('commentYourName')"
						:aria-label="t('commentYourName')">
					<textarea
						ref="draftText"
						v-model="draft.text"
						class="comment-text"
						rows="3"
						:placeholder="t('commentPlaceholder')"
						@keydown.ctrl.enter="saveDraft" />
					<div class="inc-draft-row">
						<select v-if="!isPublicLink" v-model="draft.type" :aria-label="t('incType')">
							<option v-for="ty in incConfig.types" :key="ty.id" :value="ty.id">{{ ty.label }}</option>
						</select>
						<select v-model="draft.priority" :aria-label="t('incPriority')">
							<option value="">{{ t('incNoPriority') }}</option>
							<option v-for="p in incConfig.priorities" :key="p.id" :value="p.id">{{ p.label }}</option>
						</select>
					</div>
					<div class="tool-actions">
						<button type="button" :disabled="!draft.text.trim() || (isPublicLink && !visitorName.trim()) || savingComment" @click="saveDraft">
							{{ t('save') }}
						</button>
						<button type="button" @click="cancelDraft">
							{{ t('cancel') }}
						</button>
					</div>
					<p v-if="commentsError" class="tool-hint comment-error">
						{{ commentsError }}
					</p>
				</template>
				<template v-else>
					<p v-if="placingComment" class="tool-hint">
						{{ t('commentPlace') }}
					</p>
					<div v-if="canEditComments || canAddPublicComment" class="tool-actions">
						<button v-if="!placingComment" type="button" @click="startPlacing">
							{{ t('commentAdd') }}
						</button>
						<button v-else type="button" @click="cancelPlacing">
							{{ t('cancel') }}
						</button>
					</div>
					<p v-else class="tool-hint">
						{{ t('commentReadOnly') }}
					</p>
					<label v-if="canEditComments" class="tool-check">
						<input type="checkbox" :checked="publicCommentsAllowed" :disabled="savingComment" @change="togglePublicComments">
						{{ t('commentPublicAllow') }}
					</label>
					<p v-if="canEditComments && publicCommentsAllowed" class="tool-hint">
						{{ t('commentPublicHint') }}
					</p>
				<div v-if="hasMarks" class="tool-actions">
					<button type="button" @click="togglePins">
						{{ pinsHidden ? t('pinsShow') : t('pinsHide') }}
					</button>
				</div>
					<div v-if="canEditComments && comments.length > 0" class="tool-actions">
						<button type="button" @click="openDeck">
							{{ t('deckSend') }}
						</button>
						<button v-if="deckLinkedCount > 0" type="button" :disabled="deckSyncing" @click="syncDeck(false)">
							{{ t('deckSync') }}
						</button>
						<button type="button" @click="configOpen = true">
							{{ t('incLists') }}
						</button>
					</div>
					<div v-if="comments.length > 0 && !isPublicLink" class="tool-actions">
						<button type="button" :disabled="bcfBusy" :title="t('bcfExportHint')" @click="exportBcf">
							{{ t('bcfExport') }}
						</button>
					</div>
					<select v-if="comments.length > 0" v-model="filterStatus" class="inc-filter" :aria-label="t('incStatus')" @change="refreshPins">
						<option value="">{{ t('incAllStatuses') }}</option>
						<option v-for="st in incConfig.statuses" :key="st.id" :value="st.id">{{ st.label }}</option>
					</select>
					<label v-if="resolvedCommentsCount > 0" class="tool-check">
						<input v-model="showResolved" type="checkbox" @change="refreshPins">
						{{ t('commentShowResolved') }} ({{ resolvedCommentsCount }})
					</label>
					<p v-if="deckSyncMessage" class="tool-hint">
						{{ deckSyncMessage }}
					</p>
					<p v-if="commentsError" class="tool-hint comment-error">
						{{ commentsError }}
					</p>
					<p v-if="visibleComments.length === 0 && !commentsError" class="tool-hint">
						{{ t('commentNone') }}
					</p>
					<ul class="comment-list">
						<li
							v-for="(comment, index) in visibleComments"
							:key="comment.id"
							:class="{ active: comment.id === activeCommentId, resolved: comment.resolved }">
							<button type="button" class="comment-open" @click="goToComment(comment)">
								<span class="comment-num">{{ index + 1 }}</span>
								<img v-if="comment.thumbnail" class="comment-thumb" :src="comment.thumbnail" alt="">
							</button>
							<div class="comment-body">
								<div class="comment-meta">
									{{ comment.author }} · {{ formatDate(comment.created) }}
								</div>
								<div v-if="comment.public && !isPublicLink" class="comment-public">
									{{ t('commentFromLink') }}
								</div>
								<div v-if="deckOtherCard(comment.id)" class="comment-deck">
									Deck
								</div>
								<div v-if="comment.elementName" class="comment-element">
									{{ comment.elementName }}
								</div>
								<div class="inc-badges">
									<span class="inc-badge" :class="{ done: comment.resolved }">{{ incStatusLabel(comment) }}</span>
									<span v-if="comment.priority" class="inc-badge prio" :class="'prio-' + comment.priority">{{ incPriorityLabel(comment) }}</span>
									<span class="inc-badge">{{ incTypeLabel(comment) }}</span>
									<span v-if="comment.assignedName || comment.assignedTo" class="inc-badge">@ {{ comment.assignedName || comment.assignedTo }}</span>
									<span v-if="comment.dueDate" class="inc-badge">{{ comment.dueDate }}</span>
									<span v-for="l in (comment.labels || [])" :key="l" class="inc-badge label">{{ l }}</span>
								</div>
								<p class="comment-content">
									{{ comment.text }}
								</p>
								<CommentDetails
									v-if="expandedId === comment.id"
									:comment="comment"
									:config="incConfig"
									:can-edit="canEditComments"
									:saving="savingComment"
									@update="updateComment(comment, $event)"
									@reply="replyComment(comment, $event)" />
								<div class="comment-actions">
									<button v-if="canEditComments" type="button" :disabled="savingComment" @click="toggleResolved(comment)">
										{{ comment.resolved ? t('commentReopen') : t('commentResolve') }}
									</button>
									<button type="button" @click="expandedId = expandedId === comment.id ? null : comment.id">
										{{ expandedId === comment.id ? t('incHide') : t('incDetails') }}<template v-if="(comment.replies || []).length"> ({{ comment.replies.length }})</template>
									</button>
									<button v-if="canEditComments" type="button" :disabled="savingComment" @click="removeComment(comment)">
										{{ t('delete') }}
									</button>
								</div>
							</div>
						</li>
					</ul>
				</template>
			</template>
			<template v-else>
				<h3>{{ t('section') }}</h3>
				<label class="tool-check">
					<input v-model="section.enabled" type="checkbox" @change="applySection">
					{{ t('sectionEnable') }}
				</label>
				<div class="tool-axes" role="radiogroup">
					<button
						v-for="axis in sectionAxes"
						:key="axis.id"
						type="button"
						role="radio"
						:aria-checked="String(section.axis === axis.id)"
						:class="{ active: section.axis === axis.id }"
						@click="setSectionAxis(axis.id)">
						{{ t(axis.label) }}
					</button>
				</div>
				<label class="tool-slider">
					<span>{{ t('sectionPosition') }}: <strong>{{ sectionValue }}</strong></span>
					<input
						v-model.number="section.offset"
						type="range"
						:min="sectionRange[0]"
						:max="sectionRange[1]"
						step="0.05"
						@input="onSectionSlider">
				</label>
				<label class="tool-check">
					<input v-model="section.flip" type="checkbox" @change="applySection">
					{{ t('sectionFlip') }}
				</label>
			</template>
		</section>

		<button
			type="button"
			class="theme-button"
			:title="t(theme === 'dark' ? 'lightTheme' : 'darkTheme')"
			:aria-label="t(theme === 'dark' ? 'lightTheme' : 'darkTheme')"
			@click="toggleTheme">
			<svg
				v-if="theme === 'dark'"
				viewBox="0 0 24 24"
				width="20"
				height="20"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				aria-hidden="true">
				<circle cx="12" cy="12" r="4" />
				<path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
			</svg>
			<svg
				v-else
				viewBox="0 0 24 24"
				width="20"
				height="20"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linejoin="round"
				aria-hidden="true">
				<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
			</svg>
		</button>

		<div v-if="farOrigin" class="ifcviewer-modal" role="alertdialog" aria-modal="true" :aria-label="t('farTitle')">
			<div class="ifcviewer-modal-card">
				<h3>{{ t('farTitle') }}</h3>
				<p v-if="farOrigin.far">
					<strong v-if="farOrigin.name">{{ farOrigin.name }}</strong>
					{{ t('farBody') }}
					<span class="far-coords">X ≈ {{ farFormat(farOrigin.x) }} m · Y ≈ {{ farFormat(farOrigin.y) }} m<template v-if="farOrigin.crs"> ({{ farOrigin.crs }})</template></span>
				</p>
				<p v-if="farOrigin.mismatch">
					{{ t('farMismatch') }} <strong>{{ farOrigin.previousName }}</strong> / <strong>{{ farOrigin.name }}</strong>
				</p>
				<div class="tool-actions">
					<button type="button" @click="answerFarOrigin(true)">
						{{ t('farContinue') }}
					</button>
					<button type="button" @click="answerFarOrigin(false)">
						{{ t('farCancel') }}
					</button>
				</div>
			</div>
		</div>

		<button
			type="button"
			class="credits-button"
			:title="t('creditsTitle')"
			:aria-label="t('creditsTitle')"
			@click="creditsOpen = true">
			<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
				<path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" />
			</svg>
		</button>

		<IncidentConfig v-if="configOpen" :config="incConfig" @close="configOpen = false" @save="saveIncConfig" />
		<div v-if="deckOpen" class="ifcviewer-modal" role="dialog" :aria-label="t('deckTitle')" @click.self="closeDeck">
			<div class="ifcviewer-modal-card deck-card">
				<h3>{{ t('deckTitle') }}</h3>
				<p v-if="deckLoading" class="tool-hint">
					{{ t('deckLoading') }}
				</p>
				<p v-else-if="deckError" class="comment-error">
					{{ deckError }}
				</p>
				<template v-else-if="deckResult">
					<p class="deck-done">
						{{ deckResult.existed ? t('deckUpdated') : t('deckCreated') }} ({{ deckResult.count }})
					</p>
					<a class="deck-open" :href="deckResult.url" target="_blank" rel="noopener noreferrer">{{ t('deckOpenCard') }}</a>
					<button type="button" class="deck-close" @click="closeDeck">
						{{ t('creditsClose') }}
					</button>
				</template>
				<template v-else>
					<p v-if="deckBoards.length === 0" class="tool-hint">
						{{ t('deckNoBoards') }}
					</p>
					<template v-else>
						<label v-if="deckExisting.length" class="deck-field">
							<span>{{ t('deckTarget') }}</span>
							<select v-model="deckTarget" @change="onDeckTarget">
								<option value="new">{{ t('deckTargetNew') }}</option>
								<option v-for="e in deckExisting" :key="e.link.cardId" :value="String(e.link.cardId)">{{ t('deckTargetUpdate') }}: {{ e.title }}</option>
							</select>
						</label>
						<label class="deck-field">
							<span>{{ t('deckBoard') }}</span>
							<select v-model="deckForm.boardId" :disabled="deckLinked" @change="onDeckBoard">
								<option v-for="b in deckBoards" :key="b.id" :value="b.id">{{ b.title }}</option>
							</select>
						</label>
						<label class="deck-field">
							<span>{{ t('deckStack') }}</span>
							<select v-model="deckForm.stackId" :disabled="deckLinked">
								<option v-for="st in deckStacks" :key="st.id" :value="st.id">{{ st.title }}</option>
							</select>
						</label>
						<label class="deck-field">
							<span>{{ t('deckUser') }}</span>
							<select v-model="deckForm.userId">
								<option value="">{{ t('deckNoUser') }}</option>
								<option v-for="u in deckUsers" :key="u.id" :value="u.id">{{ u.name }}</option>
							</select>
						</label>
						<label class="deck-field">
							<span>{{ t('deckDue') }}</span>
							<input v-model="deckForm.due" type="date">
						</label>
						<label class="deck-field">
							<span>{{ t('deckCardTitle') }}</span>
							<input v-model="deckForm.title" type="text">
						</label>
						<div class="deck-mode">
							<label><input type="radio" checked> {{ t('deckModeOne') }}</label>
							<label class="deck-soon"><input type="radio" disabled> {{ t('deckModeEach') }}</label>
						</div>
						<div class="deck-comments">
							<label v-for="(c, i) in comments" :key="c.id" class="tool-check">
								<input v-model="deckForm.selected" type="checkbox" :value="c.id">
								<span>{{ i + 1 }}. {{ c.text }}<em v-if="c.resolved"> ({{ t('deckDoneMark') }})</em><em v-if="deckOtherCard(c.id)"> · {{ t('deckInOther') }}</em></span>
							</label>
						</div>
						<div class="tool-actions">
							<button type="button" class="deck-primary" :disabled="deckSending || !deckForm.stackId || deckForm.selected.length === 0 || !deckForm.title.trim()" @click="sendToDeck">
								{{ deckLinked ? t('deckUpdate') : t('deckCreate') }}
							</button>
							<button type="button" @click="closeDeck">
								{{ t('cancel') }}
							</button>
						</div>
					</template>
				</template>
			</div>
		</div>
		<div v-if="creditsOpen" class="ifcviewer-modal" role="dialog" :aria-label="t('creditsTitle')" @click.self="creditsOpen = false">
			<div class="ifcviewer-modal-card credits-card">
				<h3>{{ t('creditsTitle') }}</h3>
				<p>{{ t('creditsThanks') }}</p>
				<ul class="credits-list">
					<li v-for="item in credits" :key="item.name">
						<a :href="item.url" target="_blank" rel="noopener noreferrer">{{ item.name }}</a>
						<span class="credits-license">{{ item.license }}</span>
						<span class="credits-what">{{ t(item.what) }}</span>
					</li>
				</ul>
				<div class="tool-actions">
					<button type="button" @click="creditsOpen = false">
						{{ t('creditsClose') }}
					</button>
				</div>
			</div>
		</div>

		<div v-if="notice" class="ifcviewer-notice" role="status" @click="notice = ''">
			{{ notice }}
		</div>

		<button
			v-if="spatialTree"
			type="button"
			class="tool-button tool-help"
			:class="{ 'tool-help-fed': federated }"
			:title="t('tourHelp')"
			:aria-label="t('tourHelp')"
			@click="startTour(true)">
			<span aria-hidden="true" class="tool-help-mark">?</span>
		</button>

		<div v-if="tourStep !== null && tourList[tourStep]" class="ifcviewer-tour" :aria-label="t('tourTitle')">
			<div v-if="tourBox" class="tour-highlight" :style="tourBox" />
			<div class="tour-card" :class="tourBox && tourBox.cardTop ? 'tour-card-top' : 'tour-card-bottom'">
				<h3>{{ t(tourList[tourStep].title) }}</h3>
				<p>{{ t(tourList[tourStep].text) }}</p>
				<div class="tour-actions">
					<span class="tour-count">{{ tourStep + 1 }} / {{ tourList.length }}</span>
					<button type="button" class="tour-cancel" @click="endTour">
						{{ t('tourCancel') }}
					</button>
					<button type="button" class="tour-next" @click="nextTour">
						{{ tourStep + 1 >= tourList.length ? t('tourFinish') : t('tourNext') }}
					</button>
				</div>
			</div>
		</div>

		<div v-if="status" class="ifcviewer-status" role="status">
			<p>{{ status }}</p>
			<div v-if="!failed" class="bar">
				<div
					class="bar-fill"
					:class="{ indeterminate: percent === null }"
					:style="percent === null ? {} : { width: percent + '%' }" />
			</div>
		</div>
	</div>
</template>

<script>
import ViewerController from '../ViewerController'
import SpatialTreeNode from './SpatialTreeNode.vue'
import CommentDetails from './CommentDetails.vue'
import IncidentConfig from './IncidentConfig.vue'
import { t } from '../i18n'
import { initialTheme, saveTheme } from '../services/theme'
import { buildPropertyView } from '../services/PropertiesService'
import { buildVisibilityIndex, classLabel } from '../services/VisibilityService'
import { download, elementsTable, saveBlobToFolder, saveCsv, saveCsvToFolder, selectionTable } from '../services/ExportService'
import { buildBcf } from '../services/BcfService'
import { buildDescription, cardUrl, getCard, listBoards, listStacks, checksByNumber, sendCard, setCheckbox } from '../services/DeckService'
import CommentsService, { currentUser, newId } from '../services/CommentsService'
import PublicCommentsService, { parsePublicSource, saveVisitorName, visitorName } from '../services/PublicCommentsService'
import { detectClashes, describeElement } from '../services/ClashService'
import { effectiveConfig, firstDone, firstOpen, isDone, labelOf, statusOf, statusPatch, typeOf } from '../services/IncidentModel'

const SQUARE = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1"/>`
const CUBE = '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12L4 7.5M12 12v9"/>'
const VIEWS = [
	{ id: 'plan', label: 'viewPlan', icon: `${SQUARE(4, 4, 16, 16)}<path d="M4 12h16M12 4v16"/>` },
	{ id: 'front', label: 'viewFront', icon: `${SQUARE(4, 3, 16, 12)}<path d="M12 21v-3.5M9.7 19.3L12 17l2.3 2.3"/>` },
	{ id: 'back', label: 'viewBack', icon: `${SQUARE(4, 9, 16, 12)}<path d="M12 3v3.5M9.7 4.7L12 7l2.3-2.3"/>` },
	{ id: 'left', label: 'viewLeft', icon: `${SQUARE(9, 4, 12, 16)}<path d="M3 12h3.5M4.7 9.7L7 12l-2.3 2.3"/>` },
	{ id: 'right', label: 'viewRight', icon: `${SQUARE(3, 4, 12, 16)}<path d="M21 12h-3.5M19.3 9.7L17 12l2.3 2.3"/>` },
	{ id: 'iso1', label: 'viewIso1', short: '1º', title: 'viewIso1', icon: CUBE },
	{ id: 'iso2', label: 'viewIso2', short: '2º', title: 'viewIso2', icon: CUBE },
	{ id: 'iso3', label: 'viewIso3', short: '3º', title: 'viewIso3', icon: CUBE },
	{ id: 'iso4', label: 'viewIso4', short: '4º', title: 'viewIso4', icon: CUBE },
	{ id: 'fit', label: 'viewFit', icon: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>' },
]

const normalizeText = (text) => String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

const compactScreen = () => window.matchMedia('(max-width: 899px), (max-height: 499px)').matches

export default {
	name: 'ViewerApp',
	components: { SpatialTreeNode, CommentDetails, IncidentConfig },

	props: {
		fileInfo: { type: Object, default: null },
		file: { type: Object, default: null },
		files: { type: Array, default: () => [] },
		// Solo lo usa la página pública; dentro de Archivos lo aporta Nextcloud Viewer
		publicSource: { type: String, default: null },
		// Estado de carga que mantiene Nextcloud Viewer (muestra su rueda mientras sea false)
		loaded: { type: Boolean, default: true },
	},

	watch: {
		// Al abrir un segundo archivo, Nextcloud Viewer puede volver a poner loaded=false
		// después de montar el componente; se avisa de nuevo para que quite su rueda de carga.
		loaded(value) {
			if (!value) { this.$emit('update:loaded', true) }
		},
	},

	data() {
		return {
			viewer: null,
			spatialTree: null,
			selectedEntity: null,
			propertyView: null,
			selectedTreeNode: null,
			treeOpen: false,
			propsOpen: false,
			viewsOpen: false,
			views: VIEWS,
			treeQuery: '',
			visOpen: false,
			visTab: 'container',
			visTabs: [
				{ id: 'container', label: 'byLevel' },
				{ id: 'type', label: 'byType' },
				{ id: 'system', label: 'bySystem' },
			],
			visLists: { container: [], type: [], system: [], file: [] },
			hiddenKeys: { container: [], type: [], system: [], file: [] },
			federated: false,
			fedMembers: [],
			clashes: [],
			pinsHidden: false,
			clashA: '',
			clashB: '',
			clashTol: 10,
			clashRunning: false,
			clashProgress: '',
			clashSummary: '',
			clashError: '',
			activeClashId: null,
			fedFiles: [],
			fedSelected: [],
			fedName: '',
			fedLoading: false,
			fedSaving: false,
			fedMessage: '',
			fedError: false,
			fedCreatedPath: '',
			manualHidden: [],
			isolated: null,
			ghost: false,
			activeTool: null,
			comments: [],
			commentsError: '',
			commentsEnabled: false,
			canEditComments: true,
			isPublicLink: false,
			canAddPublicComment: false,
			publicCommentsAllowed: false,
			visitorName: visitorName(),
			placingComment: false,
			draft: null,
			savingComment: false,
			showResolved: false,
			activeCommentId: null,
			exporting: false,
			measuring: false,
			measureCount: 0,
			measurePending: false,
			section: { enabled: false, axis: 'z', offset: 0, flip: false },
			sectionRange: [0, 1],
			sectionAxes: [
				{ id: 'z', label: 'sectionHorizontal' },
				{ id: 'x', label: 'sectionAlongX' },
				{ id: 'y', label: 'sectionAlongY' },
			],
			theme: initialTheme(),
			status: t('loading'),
			percent: null,
			failed: false,
			farOrigin: null,
			fileOpen: false,
			unifying: false,
			unifyResult: null,
			unifyError: '',
			notice: '',
			incConfig: effectiveConfig(null),
			expandedId: null,
			configOpen: false,
			filterStatus: '',
			deckOpen: false,
			bcfBusy: false,
			deckLoading: false,
			deckError: '',
			deckBoards: [],
			deckStacks: [],
			deckTarget: 'new',
			deckExisting: [],
			deckSyncing: false,
			deckSyncMessage: '',
			deckTick: 0,
			deckSending: false,
			deckResult: null,
			deckForm: { boardId: null, stackId: null, userId: '', due: '', title: '', selected: [] },
			creditsOpen: false,
			credits: [
				{ name: 'IfcOpenShell', url: 'https://ifcopenshell.org', license: 'LGPL-3.0', what: 'creditsIfcOpenShell' },
				{ name: 'web-ifc (That Open Company)', url: 'https://github.com/ThatOpen/engine_web-ifc', license: 'MPL-2.0', what: 'creditsWebIfc' },
				{ name: 'Three.js', url: 'https://threejs.org', license: 'MIT', what: 'creditsThree' },
				{ name: 'three-mesh-bvh', url: 'https://github.com/gkjohnson/three-mesh-bvh', license: 'MIT', what: 'creditsBvh' },
				{ name: 'Vue.js', url: 'https://vuejs.org', license: 'MIT', what: 'creditsVue' },
				{ name: 'Nextcloud', url: 'https://nextcloud.com', license: 'AGPL-3.0', what: 'creditsNextcloud' },
				{ name: 'buildingSMART / openBIM', url: 'https://www.buildingsmart.org/about/openbim/', license: '', what: 'creditsOpenBim' },
			],
			tourStep: null,
			tourList: [],
			tourBox: null,
		}
	},

	mounted() {
		document.body.classList.add('ifcviewer-open')
		this.viewer = new ViewerController(this.$refs.viewerContainer)
		this.viewer.ifc.onFarOrigin = (info) => new Promise((resolve) => {
			this.status = null
			this.farOrigin = { ...info, name: info.name || this.fileInfo?.basename || this.file?.basename || '', resolve }
		})
		this.viewer.onElementSelected = (entity) => {
			if (entity) {
				this.showProperties(entity)
				return
			}
			// Clic en el vacío del modelo
			this.selectedEntity = null
			this.propertyView = null
			this.selectedTreeNode = null
		}
		this.viewer.three.onFrame = ({ angle, length }) => this.updateCompass(angle, length)
		this.viewer.three.onMeasurementsChanged = ({ count, pending }) => {
			this.measureCount = count
			this.measurePending = pending
		}
		// Esc: primero cancela el punto a medias, después cierra la herramienta (y no cierra el visor)
		this._onKeydown = (event) => {
			if (event.key === 'Escape' && this.deckOpen) { this.closeDeck(); event.stopPropagation(); return }
			if (event.key === 'Escape' && this.creditsOpen) { this.creditsOpen = false; event.stopPropagation(); return }
			if (event.key === 'Escape' && this.tourStep !== null) { this.endTour(); event.stopPropagation(); return }
			if (event.key === 'Escape' && this.exporting) {
				event.stopPropagation()
				this._exportCancel = true
				return
			}
			if (event.key !== 'Escape' || !this.activeTool) { return }
			event.stopPropagation()
			if (this.activeTool === 'comments' && (this.draft || this.placingComment)) {
				if (this.draft) { this.cancelDraft() } else { this.cancelPlacing() }
				return
			}
			if (this.measurePending) {
				this.viewer.three.cancelPendingMeasure()
			} else {
				this.toggleTool(this.activeTool)
			}
		}
		window.addEventListener('keydown', this._onKeydown, true)
		this.viewer.ifc.onProgress = ({ phase, percent }) => {
			if (phase === 'download') {
				this.percent = percent
				this.status = percent === null ? t('downloading') : `${t('downloading')} ${percent} %`
			} else {
				this.percent = null
				this.status = t('preparing')
			}
		}

		if (!this.publicSource) {
			// Eliminamos los botones nativos de navegación de Nextcloud Viewer
			// para reservar los laterales a los paneles IFC (árbol y propiedades)
			document.querySelector('button.prev')?.remove()
			document.querySelector('button.next')?.remove()
		}

		const source = this.publicSource || this.$props.source || this.source
		if (!source) {
			this.fail(new Error('No hay source'))
			return
		}

		this._sourceUrl = source
		// Enlace público: la página propia, la de compartir de Nextcloud o cualquier visita sin sesión
		this.isPublicLink = !!this.publicSource || /\/public\.php\//.test(source) || !window.OC?.getCurrentUser?.()?.uid
		// Nextcloud Viewer monta también los visores de los archivos vecinos (con `inert`): no se carga el
		// modelo hasta que el visor es el activo, para no llenar la memoria de WebAssembly con IFC que
		// nadie está mirando.
		this.whenActive(() => this.loadSource(source)
			.then((model) => {
				if (this._destroyed) { this.viewer?.disposeModels(); return }
				const tPost = performance.now()
				// Registro global por modelID (único por instancia de web-ifc); no se vacía porque Nextcloud
				// Viewer puede montar a la vez varios visores (archivos vecinos).
				window.ifcModels ??= []
				model.members().forEach((member) => { window.ifcModels[member.modelID] = member })
				this.federated = model.members().length > 1
				this.fedMembers = model.members().map((m) => ({ modelID: m.modelID, name: m.name }))
				this.viewer.three.setTheme(this.theme)
				this.initComments()
				this.spatialTree = this.viewer.getSpatialTree()
				const index = buildVisibilityIndex(model, this.spatialTree, new Set(this.viewer.three.meshesByExpressID.keys()))
				this._visRecords = index.records // sin reactividad: puede tener miles de entradas
				this.visLists = index.lists
				if (this.federated) { this.visTab = 'file' }
				this.status = null
				this.maybeStartTour()
				console.debug('ifcviewer tiempos post-carga', Math.round(performance.now() - tPost))
				this.$emit('update:loaded', true)
			})
			.catch((error) => {
				this.fail(error)
				this.$emit('update:loaded', true)
			}))

		this.$emit('update:loaded', true)
		this.$nextTick(() => this.$emit('update:loaded', true))
	},

	beforeDestroy() {
		this._destroyed = true
		clearTimeout(this._activeTimer)
		window.removeEventListener('keydown', this._onKeydown, true)
		document.body.classList.remove('ifcviewer-open')
		this.viewer?.three.dispose()
		// Libera la memoria de WebAssembly de los modelos de este visor
		this.viewer?.disposeModels()
	},

	computed: {
		canOpenViewer() {
			return typeof window.OCA?.Viewer?.open === 'function'
		},
		visTabsShown() {
			return this.federated ? [{ id: 'file', label: 'byFile' }, ...this.visTabs] : this.visTabs
		},
		hasMarks() {
			return this.clashes.length > 0 || this.comments.length > 0 || this.activeClashId !== null
		},
		commentsByClash() {
			const map = {}
			for (const c of this.comments) { if (c.clashKey) { map[c.clashKey] = c } }
			return map
		},
		deckLinked() {
			return this.deckTarget !== 'new'
		},
		deckLinkedCount() {
			this.deckTick // eslint-disable-line no-unused-expressions
			return (this.commentsService?.decks || []).filter((d) => Array.isArray(d.ids)).length
		},
		deckUsers() {
			return this.deckBoards.find((b) => b.id === this.deckForm.boardId)?.users || []
		},
		visibleComments() {
			return this.comments.filter((c) => (this.filterStatus ? statusOf(c) === this.filterStatus : (this.showResolved || !c.resolved)))
		},
		openCommentsCount() {
			return this.comments.filter((c) => !c.resolved).length
		},
		resolvedCommentsCount() {
			return this.comments.length - this.openCommentsCount
		},
		// Ids de nodos del árbol que se muestran con la búsqueda actual (null = sin búsqueda)
		treeMatches() {
			const query = normalizeText(this.treeQuery.trim())
			if (!query || !this.spatialTree) { return null }
			const found = new Set()
			const walk = (node, ancestorMatched) => {
				const self = normalizeText(node.name).includes(query)
				let any = false
				for (const child of node.children) {
					if (walk(child, ancestorMatched || self)) { any = true }
				}
				const include = self || ancestorMatched || any
				if (include) { found.add(node.expressID) }
				return include
			}
			walk(this.spatialTree, false)
			return found
		},

		hasSelection() {
			return this.selectionIds().length > 0
		},

		sectionValue() {
			return `${Number(this.section.offset).toLocaleString(document.documentElement.lang || undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`
		},

		visActive() {
			const keys = this.hiddenKeys
			return keys.container.length + keys.type.length + keys.system.length + this.manualHidden.length > 0 || this.isolated !== null
		},
	},

	methods: {
		t,

		toggleTree() {
			this.treeOpen = !this.treeOpen
			if (this.treeOpen && compactScreen()) { this.propsOpen = false; this.viewsOpen = false; this.visOpen = false }
		},

		toggleProps() {
			this.propsOpen = !this.propsOpen
			if (this.propsOpen && compactScreen()) { this.treeOpen = false; this.viewsOpen = false; this.visOpen = false }
		},

		toggleViews() {
			this.viewsOpen = !this.viewsOpen
			if (this.viewsOpen) { this.visOpen = false }
			if (this.viewsOpen && compactScreen()) { this.treeOpen = false; this.propsOpen = false }
		},

		async loadSource(source) {
			if (!/\.ifcfed(\?|$)/i.test(source)) { return this.viewer.open(source) }
			// Definición de federación: JSON con la lista de IFC (rutas relativas a su carpeta)
			const base = new URL(source, window.location.href)
			const response = await fetch(base.href, { credentials: 'same-origin', headers: { requesttoken: window.OC?.requestToken || '' } })
			if (!response.ok) { throw new Error(`HTTP ${response.status}`) }
			const definition = await response.json()
			const stem = (path) => decodeURIComponent(path.split('/').pop()).replace(/\.[^.]+$/, '')
			const entries = (definition.models ?? []).filter((m) => m?.path).map((m) => ({
				url: new URL(m.path.split('/').map(encodeURIComponent).join('/'), base).href,
				name: m.name || stem(m.path),
				discipline: m.discipline || '',
			}))
			if (entries.length === 0) { throw new Error('Federación vacía') }
			return this.viewer.openFederation(entries, definition.name || stem(base.pathname), (index, total, entry) => {
				this._loadingEntry = entry.name
				this.status = `${t('loadingFile')} ${index + 1} / ${total}: ${entry.name}`
				this.percent = null
			})
		},

		// --- Crear una federación (archivo .ifcfed junto a los IFC) -----------------

		async toggleFederation() {
			this.toggleTool('federation')
			if (this.activeTool !== 'federation' || this.fedFiles.length) { return }
			this.fedLoading = true
			try {
				const base = new URL(this._sourceUrl, window.location.href)
				const dir = new URL('./', base)
				const response = await fetch(dir.href, {
					method: 'PROPFIND',
					credentials: 'same-origin',
					headers: { Depth: '1', requesttoken: window.OC?.requestToken || '', 'Content-Type': 'application/xml' },
					body: '<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/></d:prop></d:propfind>',
				})
				if (!response.ok && response.status !== 207) { throw new Error(`HTTP ${response.status}`) }
				const xml = new DOMParser().parseFromString(await response.text(), 'application/xml')
				const names = [...xml.getElementsByTagNameNS('DAV:', 'href')]
					.map((node) => decodeURIComponent(node.textContent.replace(/\/$/, '').split('/').pop()))
					.filter((name) => /\.ifc$/i.test(name))
					.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
				this.fedFiles = names
				const current = decodeURIComponent(base.pathname.split('/').pop())
				this.fedSelected = names.includes(current) ? [current] : []
				this.fedName = current.replace(/\.[^.]+$/, '') + ' (federado)'
			} catch (error) {
				console.error('No se pudo listar la carpeta', error)
				this.fedMessage = t('federateListError')
				this.fedError = true
			} finally {
				this.fedLoading = false
			}
		},

		async createFederation() {
			this.fedSaving = true
			this.fedMessage = ''
			this.fedError = false
			try {
				const base = new URL(this._sourceUrl, window.location.href)
				const fileName = `${this.fedName.trim().replace(/[\\/:*?"<>|]/g, '')}.ifcfed`
				const target = new URL(encodeURIComponent(fileName), new URL('./', base))
				const body = JSON.stringify({
					version: 1,
					name: this.fedName.trim(),
					models: this.fedSelected.map((path) => ({ path, name: path.replace(/\.[^.]+$/, ''), discipline: '' })),
				}, null, 2)
				const response = await fetch(target.href, {
					method: 'PUT',
					credentials: 'same-origin',
					headers: { requesttoken: window.OC?.requestToken || '', 'Content-Type': 'application/json', 'If-None-Match': '*' },
					body,
				})
				if (response.status === 412) { throw new Error(t('federateExists')) }
				if (!response.ok) { throw new Error(`HTTP ${response.status}`) }
				// Ruta dentro de los archivos del usuario, para poder abrirla con el visor
				const path = decodeURIComponent(target.pathname).replace(/^.*?\/remote\.php\/dav\/files\/[^/]+/, '')
				this.fedCreatedPath = path
				this.fedMessage = `${t('federateCreated')}: ${fileName}`
			} catch (error) {
				console.error('No se pudo crear la federación', error)
				this.fedMessage = `${t('federateError')} ${error.message}`
				this.fedError = true
			} finally {
				this.fedSaving = false
			}
		},

		openFederation() {
			try {
				window.OCA?.Viewer?.open({ path: this.fedCreatedPath })
			} catch (error) {
				console.error('No se pudo abrir la federación', error)
			}
		},

		toggleVis() {
			this.visOpen = !this.visOpen
			if (this.visOpen) { this.viewsOpen = false }
			if (this.visOpen && compactScreen()) { this.treeOpen = false; this.propsOpen = false }
		},

		// --- Exportación --------------------------------------------------

		exportBaseName(suffix) {
			let source = this.fileInfo?.basename || this.file?.basename || ''
			if (!source && this._sourceUrl) {
				try { source = decodeURIComponent(new URL(this._sourceUrl, window.location.href).pathname.split('/').pop()) } catch { /* sin nombre */ }
			}
			const name = (source || 'ifcviewer').replace(/\.[^.]+$/, '')
			return `${name} - ${suffix}`.replace(/[^\p{L}\p{N} ()._-]/gu, '')
		},

		// Guarda el CSV junto al IFC (carpeta de Nextcloud); si no se puede, lo descarga
		async saveTable(table, baseName) {
			let saved = null
			if (!this.isPublicLink && this._sourceUrl) {
				try { saved = await saveCsvToFolder(this._sourceUrl, table, baseName) } catch (error) { console.warn('ifcviewer: CSV a la carpeta', error) }
			}
			if (saved) {
				this.showNotice(`${t('csvSavedFolder')}: ${saved}`)
			} else {
				saveCsv(table, baseName)
				this.showNotice(t('csvDownloaded'))
			}
		},

		showNotice(text) {
			this.notice = text
			clearTimeout(this._noticeTimer)
			this._noticeTimer = setTimeout(() => { this.notice = '' }, 8000)
		},

		exportSelection() {
			if (!this.propertyView) { return }
			const id = this.selectedEntity?.expressID ?? ''
			this.saveTable(selectionTable(this.propertyView, t), this.exportBaseName(`${t('exportFileElement')}-${id}`))
		},

		async exportVisible() {
			const records = this._visRecords
			if (!records || this.exporting) { return }
			const isVisible = this._isVisible
			const ids = [...records.keys()].filter((id) => !isVisible || isVisible(id))
			if (ids.length === 0) { return }
			const containerNames = new Map(this.visLists.container.map((item) => [item.key, item.name]))
			this.exporting = true
			this._exportCancel = false
			this.percent = 0
			this.status = `${t('exporting')} 0 / ${ids.length} (${t('exportEsc')})`
			try {
				const table = await elementsTable({
					model: this.viewer.model,
					ids,
					records,
					containerNames,
					t,
					onProgress: (done, total) => {
						this.percent = Math.round(done / total * 100)
						this.status = `${t('exporting')} ${done} / ${total} (${t('exportEsc')})`
					},
					isCancelled: () => this._exportCancel,
				})
				if (table) { await this.saveTable(table, this.exportBaseName(t('exportFileElements'))) }
			} catch (error) {
				console.error('Error exportando', error)
			} finally {
				this.exporting = false
				this.percent = null
				this.status = null
			}
		},

		// --- Herramientas: medición y plano de corte ----------------------

		toggleTool(tool) {
			this.activeTool = this.activeTool === tool ? null : tool
			this.measuring = this.activeTool === 'measure'
			if (this.activeTool !== 'comments') {
				this.cancelPlacing()
				this.draft = null
			}
			const three = this.viewer?.three
			three?.setMeasureMode(this.measuring)
			if (this.activeTool === 'section') {
				this.setSectionAxis(this.section.axis, true)
			}
			// Sitio para el panel en pantallas pequeñas
			if (this.activeTool && compactScreen()) {
				this.treeOpen = false
				this.propsOpen = false
				this.viewsOpen = false
				this.visOpen = false
			}
		},

		// --- Colisiones -----------------------------------------------------------

		clashPairs() {
			const a = this.clashA
			const b = this.clashB
			const ids = this.fedMembers.map((m) => m.modelID)
			if (a === '' && b === '') { return null }
			if (a !== '' && b !== '') { return a === b ? [] : [[a, b]] }
			const fixed = a !== '' ? a : b
			return ids.filter((id) => id !== fixed).map((id) => [fixed, id])
		},

		async runClashes() {
			const three = this.viewer?.three
			const model = this.viewer?.model
			if (!three || !model || this.clashRunning) { return }
			this.clashRunning = true
			this.clashError = ''
			this.clashSummary = ''
			this.clashes = []
			this.activeClashId = null
			three.clearSelection()
			this.isolateClashFiles()
			this.refreshClashPins()
			this.showPins()
			this._clashControl = { cancelled: false }
			try {
				const result = await detectClashes({
					meshesByExpressID: three.meshesByExpressID,
					model,
					tolerance: Math.max(0, Number(this.clashTol) || 0) / 1000,
					pairs: this.clashPairs(),
					control: this._clashControl,
					onProgress: (done, total) => { this.clashProgress = `${done} / ${total}` },
				})
				const list = result.clashes.map((c) => {
					const A = describeElement(model, c.a)
					const B = describeElement(model, c.b)
					return { ...c, A, B, key: [A.globalId, B.globalId].sort().join('|') }
				})
				list.sort((p, q) => (p.A.file + p.B.file + p.A.type).localeCompare(q.A.file + q.B.file + q.A.type, undefined, { numeric: true }))
				list.forEach((c, i) => { c.n = i + 1 })
				this.clashes = list.map((c) => Object.freeze(c))
				this.clashSummary = `${list.length > 0 ? list.length : 0} ${t('clashFound')} · ${result.candidates} ${t('clashChecked')}`
					+ (result.cancelled ? ` · ${t('clashStopped')}` : '')
				if (list.length > 0 && this.clashPairs()?.length === 1 && this.clashA !== '' && this.clashB !== '') {
					// Con solo dos disciplinas se muestra ya la primera colisión
					this.refreshClashPins()
					this.goToClash(this.clashes[0])
				}
				if (list.length === 0 && !result.cancelled) { this.clashSummary = `${t('clashNone')} (${result.candidates} ${t('clashChecked')})` }
				this.refreshClashPins()
			} catch (error) {
				console.error('Error detectando colisiones', error)
				this.clashError = String(error?.message || error)
			} finally {
				this.clashRunning = false
			}
		},

		// Quita chinchetas y resaltado para ver el modelo limpio, sin perder colisiones ni comentarios
		togglePins() {
			const three = this.viewer?.three
			if (!three) { return }
			this.pinsHidden = !this.pinsHidden
			three.setPinsVisible(!this.pinsHidden)
			if (this.pinsHidden) {
				three.clearSelection()
				this.activeClashId = null
				this.activeCommentId = null
			}
		},

		showPins() {
			if (!this.pinsHidden) { return }
			this.pinsHidden = false
			this.viewer?.three.setPinsVisible(true)
		},

		// Con dos archivos elegidos, el resto de archivos se oculta (se pueden volver a mostrar en Visibilidad)
		isolateClashFiles() {
			if (this.clashA === '' || this.clashB === '' || this.clashA === this.clashB) { return }
			const keep = new Set([this.clashA, this.clashB])
			this.hiddenKeys = {
				...this.hiddenKeys,
				file: this.fedMembers.filter((m) => !keep.has(m.modelID)).map((m) => m.name),
			}
			this.ghost = false
			this.applyVisibility()
		},

		// Comentario asociado a una colisión (misma pareja de GlobalId), si existe
		clashComment(clash) {
			return this.commentsByClash[clash.key] || null
		},

		openClashComment(clash) {
			const comment = this.clashComment(clash)
			if (!comment) { return }
			this.activeTool = null
			this.toggleTool('comments')
			this.goToComment(comment)
		},

		stopClashes() {
			if (this._clashControl) { this._clashControl.cancelled = true }
		},

		refreshClashPins() {
			this.viewer?.three.setPins(
				this.clashes.map((c) => ({ id: c.id, point: c.point, label: c.n })),
				this.activeClashId,
				(id) => {
					const clash = this.clashes.find((c) => c.id === id)
					if (clash) {
						if (this.activeTool !== 'clashes') { this.toggleTool('clashes') }
						this.goToClash(clash)
					}
				},
				'clash',
			)
		},

		goToClash(clash) {
			this.showPins()
			this.activeClashId = clash.id
			this.viewer?.three.showClash(clash.a, clash.b, clash.point, clash.extent)
			this.refreshClashPins()
		},

		exportClashes() {
			const ifcPoint = (p) => [p[0], -p[2], p[1]].map((v) => Math.round(v * 1000) / 1000)
			const table = [[
				t('clashNum'), t('clashFileA'), t('clashGuidA'), t('clashNameA'), t('clashTypeA'), t('clashIdA'),
				t('clashFileB'), t('clashGuidB'), t('clashNameB'), t('clashTypeB'), t('clashIdB'),
				t('clashOverlapMm'), 'X (m)', 'Y (m)', 'Z (m)',
			]]
			for (const c of this.clashes) {
				const [x, y, z] = ifcPoint(c.point)
				table.push([
					c.n, c.A.file, c.A.globalId, c.A.name, c.A.type, c.A.localID,
					c.B.file, c.B.globalId, c.B.name, c.B.type, c.B.localID,
					Math.round(c.overlap * 1000), x, y, z,
				])
			}
			this.saveTable(table, this.exportBaseName(t('clashFileName')))
		},

		commentClash(clash) {
			const three = this.viewer?.three
			if (!three) { return }
			const already = this.activeClashId === clash.id
			if (!already) { this.goToClash(clash) }
			// El borrador se abre al instante; la miniatura se toma cuando la cámara ya está encuadrada
			const draft = {
				point: clash.point,
				expressID: clash.a,
				globalId: clash.A.globalId,
				globalIds: [clash.A.globalId, clash.B.globalId].filter(Boolean),
				elementName: `${clash.A.name || clash.A.type} × ${clash.B.name || clash.B.type}`,
				camera: three.getCameraState(),
				thumbnail: already ? three.captureThumbnail() : null,
				clashKey: clash.key,
				type: 'clash',
				priority: '',
				text: `${t('clashCommentText')} ${clash.A.file} (${clash.A.name || clash.A.type}, ${clash.A.globalId}) × ${clash.B.file} (${clash.B.name || clash.B.type}, ${clash.B.globalId})`,
			}
			this.draft = draft
			this.activeTool = null
			this.toggleTool('comments')
			if (!already) {
				setTimeout(() => {
					if (this.draft !== draft) { return }
					this.$set(this.draft, 'camera', three.getCameraState())
					this.$set(this.draft, 'thumbnail', three.captureThumbnail())
				}, 950)
			}
		},

		// --- Enviar comentarios a Deck ---------------------------------------

		deckOtherCard(commentId) {
			this.deckTick // eslint-disable-line no-unused-expressions
			return (this.commentsService?.decks || []).some((d) => Array.isArray(d.ids) && d.ids.includes(commentId))
		},

		sourceFileName() {
			try { return decodeURIComponent(new URL(this._sourceUrl, window.location.href).pathname.split('/').pop()) } catch { return '' }
		},

		// Exporta las incidencias a BCF 2.1 (.bcf) junto al IFC; si no se puede guardar en la carpeta, lo descarga
		async exportBcf() {
			this.bcfBusy = true
			try {
				const fileId = this.fileInfo?.fileid || this.fileInfo?.id
				const fileUrl = fileId && !this.publicSource ? `${window.location.origin}${window.OC?.generateUrl?.('/f/{id}', { id: fileId }) || ''}` : ''
				const user = window.OC?.getCurrentUser?.()
				const members = this.viewer?.model?.members?.() ?? []
				const files = (members.length && members.every((m) => m.name) ? members.map((m) => m.name) : [this.fileInfo?.basename || this.file?.basename || this.sourceFileName() || 'model.ifc']).map((name) => ({ name }))
				const blob = await buildBcf({
					comments: this.comments,
					config: this.incConfig,
					files,
					projectName: this.exportBaseName('').replace(/ - $/, ''),
					projectId: this.fileInfo?.fileid ? String(this.fileInfo.fileid) : files.map((f) => f.name).join('|'),
					fileUrl,
					me: user ? { id: user.uid, email: user.email || '' } : null,
					fallbackTitle: t('bcfIssue'),
				})
				const base = this.exportBaseName('BCF')
				let saved = null
				if (!this.publicSource && this._sourceUrl) {
					try { saved = await saveBlobToFolder(this._sourceUrl, blob, base, 'bcf', 'application/octet-stream') } catch (error) { console.warn('ifcviewer: BCF a la carpeta', error) }
				}
				if (saved) {
					this.showNotice(`${t('bcfSavedFolder')}: ${saved}`)
				} else {
					download(`${base}.bcf`, blob)
					this.showNotice(t('bcfDownloaded'))
				}
			} catch (error) {
				console.error('ifcviewer: BCF', error)
				this.showNotice(`${t('bcfError')}: ${error.message || error}`)
			} finally {
				this.bcfBusy = false
			}
		},

		async openDeck() {
			this.deckOpen = true
			this.deckError = ''
			this.deckResult = null
			this.deckLoading = true
			try {
				this.deckBoards = await listBoards()
				// Tarjetas ya enviadas que siguen existiendo (las borradas en Deck se descartan)
				const decks = this.commentsService?.decks || []
				const cards = await Promise.all(decks.map((d) => getCard(d).catch(() => null)))
				this.deckExisting = decks
					.map((link, i) => ({ link, card: cards[i], title: cards[i]?.title || '' }))
					.filter((e) => e.card && this.deckBoards.some((b) => b.id === e.link.boardId))
				this.deckTarget = 'new'
				await this.onDeckTarget()
			} catch (error) {
				console.error('Deck no disponible', error)
				this.deckError = error.status === 404 ? t('deckUnavailable') : `${t('deckError')} (${error.status ? 'HTTP ' + error.status : error.message})`
			} finally {
				this.deckLoading = false
			}
		},

		async onDeckTarget() {
			const fileName = this.fileInfo?.basename || this.file?.basename || ''
			const existing = this.deckExisting.find((e) => String(e.link.cardId) === this.deckTarget)
			if (!existing) {
				// Tarjeta nueva: por defecto los comentarios que aún no están en ninguna tarjeta
				const pending = this.comments.filter((c) => !this.deckOtherCard(c.id)).map((c) => c.id)
				this.deckForm = {
					boardId: this.deckForm.boardId ?? this.deckBoards[0]?.id ?? null,
					stackId: null,
					userId: '',
					due: '',
					title: `${t('deckCardPrefix')} ${fileName}`.trim(),
					selected: pending.length ? pending : this.comments.map((c) => c.id),
				}
				await this.onDeckBoard()
				return
			}
			const { link, card } = existing
			this.deckForm = {
				boardId: link.boardId,
				stackId: card.stackId,
				userId: card.assignedUsers?.[0]?.participant?.uid || '',
				due: card.duedate ? String(card.duedate).slice(0, 10) : '',
				title: card.title || '',
				selected: (link.ids || []).filter((id) => this.comments.some((c) => c.id === id)),
			}
			this.deckStacks = await listStacks(link.boardId)
		},

		async onDeckBoard() {
			if (this.deckForm.boardId == null) { this.deckStacks = []; return }
			const board = this.deckBoards.find((b) => b.id === this.deckForm.boardId)
			let stacks = board?.stacks || []
			if (stacks.length === 0) { stacks = await listStacks(this.deckForm.boardId) }
			this.deckStacks = stacks
			this.deckForm.stackId = stacks[0]?.id ?? null
			if (!this.deckUsers.some((u) => u.id === this.deckForm.userId)) { this.deckForm.userId = '' }
		},

		closeDeck() {
			this.deckOpen = false
		},

		async sendToDeck() {
			this.deckSending = true
			this.deckError = ''
			try {
				// Primero se traen los cambios hechos en Deck para no pisarlos
				if (this.deckLinked) { await this.syncDeck(true) }
				const chosen = this.comments.filter((c) => this.deckForm.selected.includes(c.id))
				const fileId = this.fileInfo?.fileid || this.fileInfo?.id
				const fileUrl = fileId ? `${window.location.origin}${window.OC?.generateUrl?.('/f/{id}', { id: fileId }) || ''}` : ''
				const description = buildDescription({
					comments: chosen,
					fileName: this.fileInfo?.basename || this.file?.basename || '',
					fileUrl,
					t,
				})
				const existing = this.deckExisting.find((e) => String(e.link.cardId) === this.deckTarget)
				const result = await sendCard({
					link: existing ? existing.link : null,
					boardId: this.deckForm.boardId,
					stackId: this.deckForm.stackId,
					title: this.deckForm.title.trim(),
					description,
					due: this.deckForm.due,
					userId: this.deckForm.userId,
				})
				const entry = { boardId: result.boardId, stackId: result.stackId, cardId: result.cardId, ids: chosen.map((c) => c.id) }
				const decks = (this.commentsService.decks || []).filter((d) => d.cardId !== entry.cardId)
				// Un comentario va en una sola tarjeta: se quita de las demás
				for (const d of decks) { if (Array.isArray(d.ids)) { d.ids = d.ids.filter((id) => !entry.ids.includes(id)) } }
				await this.commentsService.saveDecks([...decks, entry])
				this.deckTick++
				this.deckResult = { url: cardUrl(result), existed: result.existed, count: chosen.length }
			} catch (error) {
				console.error('Error enviando a Deck', error)
				this.deckError = `${t('deckError')} (${error.status ? 'HTTP ' + error.status : error.message})`
			} finally {
				this.deckSending = false
			}
		},

		// Deck → visor: las casillas marcadas en Deck resuelven el comentario (y al revés).
		// En las casillas manda Deck; los cambios del visor se envían al instante (pushCheckbox).
		async syncDeck(silent) {
			const decks = (this.commentsService?.decks || []).filter((d) => Array.isArray(d.ids))
			if (decks.length === 0 || this.deckSyncing) { return }
			this.deckSyncing = true
			this.deckSyncMessage = ''
			try {
				const now = new Date().toISOString()
				const want = new Map()
				let missing = 0
				for (const link of decks) {
					const card = await getCard(link)
					if (!card) { missing++; continue }
					const checks = checksByNumber(card.description)
					link.ids.forEach((id, i) => {
						if (checks[i + 1] !== undefined) { want.set(id, checks[i + 1]) }
					})
				}
				let changed = 0
				const next = this.comments.map((c) => {
					if (want.has(c.id) && isDone(this.incConfig, c) !== want.get(c.id)) {
						changed++
						return { ...c, ...statusPatch(this.incConfig, want.get(c.id) ? firstDone(this.incConfig) : firstOpen(this.incConfig)) }
					}
					return c
				})
				if (changed > 0 && await this.persistComments(next)) { this.refreshPins() }
				if (!silent) {
					this.deckSyncMessage = changed > 0 ? `${t('deckSynced')}: ${changed}` : (missing ? t('deckMissing') : (want.size === 0 ? t('deckNoChecks') : t('deckUpToDate')))
				}
			} catch (error) {
				console.error('Sincronización con Deck', error)
				if (!silent) { this.deckSyncMessage = `${t('deckError')} (${error.status ? 'HTTP ' + error.status : error.message})` }
			} finally {
				this.deckSyncing = false
			}
		},

		async pushCheckbox(commentId, checked) {
			const link = (this.commentsService?.decks || []).find((d) => Array.isArray(d.ids) && d.ids.includes(commentId))
			if (!link) { return }
			try {
				await setCheckbox(link, link.ids.indexOf(commentId) + 1, checked)
			} catch (error) {
				console.error('No se pudo actualizar la casilla en Deck', error)
				this.commentsError = `${t('deckError')} (${error.status ? 'HTTP ' + error.status : error.message})`
			}
		},

		// --- Comentarios -----------------------------------------------------

		async initComments() {
			if (!this._sourceUrl) { return }
			if (this.isPublicLink) { await this.initPublicComments(); return }
			const permissions = this.fileInfo?.permissions
			this.canEditComments = typeof permissions === 'string' ? /[WNV]/.test(permissions) : true
			this.commentsService = new CommentsService(this._sourceUrl)
			try {
				this.comments = await this.commentsService.load()
				this.incConfig = effectiveConfig(this.commentsService.config)
				this.publicCommentsAllowed = this.commentsService.publicComments
				this.commentsEnabled = true
				this.refreshPins()
				this.deckTick++
				this.syncDeck(true)
			} catch (error) {
				console.error('Comentarios no disponibles', error)
				// Sin acceso a los comentarios no se ofrece la herramienta
			}
		},

		async initPublicComments() {
			this.canEditComments = false
			const share = parsePublicSource(this._sourceUrl)
			if (!share) { return }
			this.publicService = new PublicCommentsService(share)
			try {
				const { enabled, comments } = await this.publicService.load()
				if (!enabled) { return }
				this.comments = comments
				this.incConfig = effectiveConfig(this.publicService.config)
				this.canAddPublicComment = true
				this.commentsEnabled = true
				this.refreshPins()
			} catch (error) {
				console.info('Comentarios no disponibles en este enlace', error)
			}
		},

		async togglePublicComments(event) {
			const enabled = event.target.checked
			this.savingComment = true
			this.commentsError = ''
			try {
				this.comments = await this.commentsService.savePublicComments(enabled)
				this.publicCommentsAllowed = enabled
			} catch (error) {
				console.error('No se pudo cambiar el permiso de comentarios públicos', error)
				event.target.checked = !enabled
				this.publicCommentsAllowed = !enabled
				this.commentsService.publicComments = !enabled
				this.commentsError = `${t('commentSaveError')} (${error.status ? 'HTTP ' + error.status : error.message})`
			} finally {
				this.savingComment = false
			}
		},

		async savePublicDraft() {
			const author = this.visitorName.trim()
			if (!author) { return }
			this.savingComment = true
			this.commentsError = ''
			try {
				const { point, camera, expressID, globalId, elementName, thumbnail, priority } = this.draft
				const comment = await this.publicService.add({
					author, text: this.draft.text.trim(), priority: priority || '', point, camera,
					expressID: expressID || 0, globalId: globalId || '', elementName: elementName || '', thumbnail: thumbnail || '',
				})
				saveVisitorName(author)
				this.comments = [...this.comments, comment]
				this.draft = null
				this.activeCommentId = comment.id
				this.refreshPins()
			} catch (error) {
				console.error('Error enviando el comentario', error)
				this.commentsError = error.status === 429 ? t('commentTooMany') : `${t('commentPublicError')} (${error.status ? 'HTTP ' + error.status : error.message})`
			} finally {
				this.savingComment = false
			}
		},

		formatDate(iso) {
			const date = new Date(iso)
			if (Number.isNaN(date.getTime())) { return '' }
			return date.toLocaleString(document.documentElement.lang || undefined, { dateStyle: 'short', timeStyle: 'short' })
		},

		refreshPins() {
			const three = this.viewer?.three
			if (!three) { return }
			three.setPins(
				this.visibleComments.map((c) => ({ id: c.id, point: c.point, resolved: c.resolved })),
				this.activeCommentId,
				(id) => this.onPinClick(id),
			)
		},

		onPinClick(id) {
			const comment = this.comments.find((c) => c.id === id)
			if (!comment) { return }
			this.activeTool = null
			this.toggleTool('comments')
			this.goToComment(comment)
		},

		startPlacing() {
			const three = this.viewer?.three
			this.placingComment = true
			three.setCommentMode(true)
			three.onCommentPlace = (placed) => this.onCommentPlaced(placed)
		},

		cancelPlacing() {
			this.placingComment = false
			this.viewer?.three.setCommentMode(false)
		},

		onCommentPlaced({ point, expressID }) {
			const three = this.viewer.three
			this.cancelPlacing()
			let line = null
			try { line = this.viewer?.model?.getLine(expressID) } catch { /* sin datos del elemento */ }
			this.draft = {
				point,
				expressID,
				globalId: line?.GlobalId?.value || '',
				elementName: line?.Name?.value || '',
				camera: three.getCameraState(),
				thumbnail: three.captureThumbnail(),
				text: '',
				type: 'issue',
				priority: '',
			}
			this.$nextTick(() => this.$refs.draftText?.focus())
		},

		cancelDraft() {
			this.draft = null
		},

		async saveDraft() {
			if (!this.draft || !this.draft.text.trim()) { return }
			if (this.isPublicLink) { await this.savePublicDraft(); return }
			const user = currentUser()
			const now = new Date().toISOString()
			const comment = {
				id: newId(),
				...(this.draft.clashKey ? { clashKey: this.draft.clashKey } : {}),
				author: user.name,
				authorId: user.id,
				created: now,
				updated: now,
				text: this.draft.text.trim(),
				resolved: false,
				status: firstOpen(this.incConfig),
				type: this.draft.type || (this.draft.clashKey ? 'clash' : 'issue'),
				priority: this.draft.priority || '',
				assignedTo: '',
				assignedName: '',
				dueDate: '',
				labels: [],
				replies: [],
				point: this.draft.point,
				camera: this.draft.camera,
				expressID: this.draft.expressID,
				globalId: this.draft.globalId,
				elementName: this.draft.elementName,
				thumbnail: this.draft.thumbnail,
			}
			if (await this.persistComments([...this.comments, comment])) {
				this.draft = null
				this.activeCommentId = comment.id
				this.refreshPins()
			}
		},

		async toggleResolved(comment) {
			const done = isDone(this.incConfig, comment)
			const patch = statusPatch(this.incConfig, done ? firstOpen(this.incConfig) : firstDone(this.incConfig))
			const next = this.comments.map((c) => (c.id === comment.id ? { ...c, ...patch } : c))
			if (await this.persistComments(next)) {
				this.refreshPins()
				await this.pushCheckbox(comment.id, !done)
			}
		},

		// Cambia campos de una incidencia (estado, prioridad, tipo, responsable, fecha, etiquetas)
		async updateComment(comment, changes) {
			let patch = { ...changes, updated: new Date().toISOString() }
			if (changes.status) { patch = { ...patch, ...statusPatch(this.incConfig, changes.status) } }
			const wasDone = isDone(this.incConfig, comment)
			const next = this.comments.map((c) => (c.id === comment.id ? { ...c, ...patch } : c))
			if (await this.persistComments(next)) {
				this.refreshPins()
				if (changes.status && wasDone !== !!patch.resolved) { await this.pushCheckbox(comment.id, !!patch.resolved) }
			}
		},

		async replyComment(comment, text) {
			const user = currentUser()
			const now = new Date().toISOString()
			const reply = { id: newId(), author: user.name, authorId: user.id, created: now, text }
			const next = this.comments.map((c) => (c.id === comment.id ? { ...c, replies: [...(c.replies || []), reply], updated: now } : c))
			await this.persistComments(next)
		},

		async saveIncConfig(config) {
			try {
				await this.commentsService.saveConfig(config)
				this.incConfig = effectiveConfig(this.commentsService.config)
				this.configOpen = false
				this.refreshPins()
			} catch (error) {
				console.error('Error guardando las listas', error)
				this.commentsError = `${t('commentSaveError')} (${error.status ? 'HTTP ' + error.status : error.message})`
				this.configOpen = false
			}
		},

		incStatusLabel(comment) { return labelOf(this.incConfig.statuses, statusOf(comment)) },
		incTypeLabel(comment) { return labelOf(this.incConfig.types, typeOf(comment)) },
		incPriorityLabel(comment) { return labelOf(this.incConfig.priorities, comment.priority) },

		async removeComment(comment) {
			if (!window.confirm(t('commentDeleteConfirm'))) { return }
			if (await this.persistComments(this.comments.filter((c) => c.id !== comment.id))) {
				this.activeCommentId = null
				this.refreshPins()
			}
		},

		async persistComments(next) {
			this.savingComment = true
			this.commentsError = ''
			try {
				this.comments = await this.commentsService.save(next)
				return true
			} catch (error) {
				console.error('Error guardando comentarios', error)
				this.commentsError = `${t('commentSaveError')} (${error.status ? 'HTTP ' + error.status : error.message})`
				return false
			} finally {
				this.savingComment = false
			}
		},

		goToComment(comment) {
			this.showPins()
			this.activeCommentId = comment.id
			this.viewer?.three.setCameraState(comment.camera)
			this.refreshPins()
		},

		undoMeasurement() {
			this.viewer?.three.undoMeasurement()
		},

		clearMeasurements() {
			this.viewer?.three.clearMeasurements()
		},

		setSectionAxis(axis, keepOffset = false) {
			const three = this.viewer?.three
			if (!three) { return }
			const [min, max] = three.getSectionRange(axis)
			const changed = axis !== this.section.axis
			this.sectionRange = [Number(min.toFixed(2)), Number(max.toFixed(2))]
			this.section.axis = axis
			// Al cambiar de eje o la primera vez, el plano arranca en el centro del modelo
			if (changed || !keepOffset || this.section.offset < min || this.section.offset > max) {
				this.section.offset = Number(((min + max) / 2).toFixed(2))
			}
			this.applySection()
		},

		onSectionSlider() {
			// Mover el deslizador activa el corte
			if (!this.section.enabled) { this.section.enabled = true }
			this.applySection()
		},

		applySection() {
			this.viewer?.three.setSection({ ...this.section })
		},

		// --- Visibilidad --------------------------------------------------

		visName(tab, item) {
			if (tab === 'type') { return classLabel(item.name) }
			if (tab === 'file') { return item.name }
			if (item.name) { return item.name }
			return t(tab === 'system' ? 'noSystem' : 'noLevel')
		},

		isKeyHidden(tab, key) {
			return this.hiddenKeys[tab].includes(key)
		},

		toggleKey(tab, key) {
			const keys = this.hiddenKeys[tab]
			this.hiddenKeys = { ...this.hiddenKeys, [tab]: keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key] }
			this.applyVisibility()
		},

		onlyKey(tab, key) {
			this.hiddenKeys = { ...this.hiddenKeys, [tab]: this.visLists[tab].map((i) => i.key).filter((k) => k !== key) }
			this.applyVisibility()
		},

		setAllKeys(tab, visible) {
			this.hiddenKeys = { ...this.hiddenKeys, [tab]: visible ? [] : this.visLists[tab].map((i) => i.key) }
			this.applyVisibility()
		},

		// Elementos con geometría de la selección actual (un elemento, o todo lo que cuelga de un nodo del árbol)
		selectionIds() {
			const three = this.viewer?.three
			if (!three) { return [] }
			const node = this.selectedTreeNode
			if (node?.children?.length) {
				const ids = []
				const walk = (n) => {
					if (three.meshesByExpressID.has(n.expressID)) { ids.push(n.expressID) }
					n.children?.forEach(walk)
				}
				walk(node)
				return ids
			}
			const id = this.selectedEntity?.expressID ?? node?.expressID
			return id !== undefined && three.meshesByExpressID.has(id) ? [id] : []
		},

		hideSelection() {
			this.manualHidden = [...new Set([...this.manualHidden, ...this.selectionIds()])]
			this.applyVisibility()
		},

		isolateSelection() {
			this.isolated = this.selectionIds()
			this.applyVisibility()
		},

		showAll() {
			this.hiddenKeys = { container: [], type: [], system: [], file: [] }
			this.manualHidden = []
			this.isolated = null
			this.applyVisibility()
		},

		applyVisibility() {
			const three = this.viewer?.three
			const records = this._visRecords
			if (!three || !records) { return }
			const hidden = {
				container: new Set(this.hiddenKeys.container),
				type: new Set(this.hiddenKeys.type),
				system: new Set(this.hiddenKeys.system),
				file: new Set(this.hiddenKeys.file),
			}
			const manual = new Set(this.manualHidden)
			const isolated = this.isolated ? new Set(this.isolated) : null
			const isVisible = (id) => {
				if (manual.has(id) || (isolated && !isolated.has(id))) { return false }
				const r = records.get(id)
				return !(r && (hidden.container.has(r.container) || hidden.type.has(r.type) || hidden.system.has(r.system) || hidden.file.has(r.file)))
			}
			this._isVisible = isVisible
			if (three.applyVisibility(isVisible, this.ghost ? 'ghost' : 'hide')) {
				// La selección ha quedado oculta
				this.selectedEntity = null
				this.propertyView = null
				this.selectedTreeNode = null
			}
		},

		// Se actúa directamente sobre el DOM (cada fotograma) para no pasar por la reactividad de Vue
		updateCompass(angle, length) {
			const needle = this.$refs.compassNeedle
			if (!needle) { return }
			const deg = (angle * 180 / Math.PI).toFixed(1)
			// En vista en planta la aguja es completa; al mirar de canto se acorta y se atenúa
			const scale = Math.max(0.35, length).toFixed(3)
			needle.setAttribute('transform', `rotate(${deg} 24 24) translate(24 24) scale(1 ${scale}) translate(-24 -24)`)
			// La "N" gira con el norte pero siempre se lee derecha
			this.$refs.compassLabel?.setAttribute('transform', `rotate(${deg} 24 24) rotate(${(-angle * 180 / Math.PI).toFixed(1)} 24 7.5)`)
			needle.style.opacity = String(0.45 + 0.55 * Math.min(1, length))
		},

		goToView(id) {
			this.viewer?.three.setView(id)
			if (compactScreen()) { this.viewsOpen = false }
		},

		async showProperties(entity) {
			this.selectedEntity = entity
			this.propsOpen = true
			if (compactScreen()) { this.treeOpen = false }
			try {
				const view = await buildPropertyView(window.ifcModels[entity.modelID ?? this.viewer.model.modelID] || this.viewer.model, entity, t)
				// Si mientras tanto se eligió otro elemento, esta respuesta ya no vale
				if (this.selectedEntity === entity) { this.propertyView = view }
			} catch (error) {
				console.error('Error leyendo propiedades', error)
			}
		},

		toggleTheme() {
			this.theme = this.theme === 'dark' ? 'light' : 'dark'
			saveTheme(this.theme)
			this.viewer?.three.setTheme(this.theme)
			if (this.ghost && this.visActive) { this.applyVisibility() }
		},

		// Ejecuta `start` cuando este visor es el activo (no está dentro de un elemento `inert`)
		whenActive(start) {
			if (this.publicSource) { start(); return }
			const check = () => {
				if (this._destroyed) { return }
				if (this.$el.closest?.('[inert]')) {
					this._activeTimer = setTimeout(check, 300)
					return
				}
				start()
			}
			// Margen para que Nextcloud Viewer marque como inertes los visores que no se muestran
			this._activeTimer = setTimeout(check, 350)
		},

		// --- Tutorial -----------------------------------------------------

		startTour(force = false) {
			const defs = [
				{ sel: null, title: 'tourWelcomeTitle', text: 'tourWelcomeText' },
				{ sel: '.dropdown-tree', title: 'tourTreeTitle', text: 'tourTreeText' },
				{ sel: '.dropdown-props', title: 'tourPropsTitle', text: 'tourPropsText' },
				{ sel: '.dropdown-views', title: 'tourViewsTitle', text: 'tourViewsText' },
				{ sel: '.dropdown-vis', title: 'tourVisTitle', text: 'tourVisText' },
				{ sel: '.dropdown-file', title: 'tourFileTitle', text: 'tourFileText' },
				{ sel: '.tool-measure', title: 'tourMeasureTitle', text: 'tourMeasureText' },
				{ sel: '.tool-section', title: 'tourSectionTitle', text: 'tourSectionText' },
				{ sel: '.tool-comments', title: 'tourCommentsTitle', text: 'tourCommentsText' },
				{ sel: '.tool-federation', title: 'tourFederationTitle', text: 'tourFederationText' },
				{ sel: '.tool-clashes', title: 'tourClashesTitle', text: 'tourClashesText' },
				{ sel: '.compass', title: 'tourCompassTitle', text: 'tourCompassText' },
				{ sel: '.theme-button', title: 'tourThemeTitle', text: 'tourThemeText' },
				{ sel: '.credits-button', title: 'tourCreditsTitle', text: 'tourCreditsText' },
				{ sel: '.tool-help', title: 'tourHelpTitle', text: 'tourHelpText' },
			]
			if (!force && (this.$el.closest?.('[inert]') || this.tourStep !== null || this.farOrigin)) { return }
			this.tourList = defs.filter((step) => !step.sel || this.$el.querySelector(step.sel))
			this.activeTool = null
			this.tourStep = 0
			this.$nextTick(() => this.placeTour())
		},

		placeTour() {
			const step = this.tourList[this.tourStep]
			const target = step?.sel ? this.$el.querySelector(step.sel) : null
			if (!target) { this.tourBox = null; return }
			const root = this.$el.getBoundingClientRect()
			const rect = target.getBoundingClientRect()
			const pad = 6
			this.tourBox = {
				left: `${rect.left - root.left - pad}px`,
				top: `${rect.top - root.top - pad}px`,
				width: `${rect.width + pad * 2}px`,
				height: `${rect.height + pad * 2}px`,
				cardTop: (rect.top + rect.height / 2 - root.top) > root.height / 2,
			}
		},

		nextTour() {
			if (this.tourStep + 1 >= this.tourList.length) { this.endTour(); return }
			this.tourStep++
			this.$nextTick(() => this.placeTour())
		},

		endTour() {
			this.tourStep = null
			this.tourBox = null
			// Devuelve el control al visor: foco fuera del botón que desaparece y controles activos
			try { document.activeElement?.blur?.() } catch { /* sin foco */ }
			const controls = this.viewer?.three?.controls
			if (controls) { controls.enabled = true }
			try { localStorage.setItem('ifcviewer.tourDone', '1') } catch { /* sin almacenamiento */ }
		},

		maybeStartTour() {
			let done = false
			try { done = localStorage.getItem('ifcviewer.tourDone') === '1' } catch { /* sin almacenamiento */ }
			if (!done) { setTimeout(() => this.startTour(false), 900) }
		},

		// Ruta de la federación dentro de los archivos del usuario (para el servidor)
		federationPath() {
			const match = /\/remote\.php\/dav\/files\/[^/]+(\/[^?#]*)/.exec(new URL(this._sourceUrl, window.location.href).pathname)
			return match ? decodeURIComponent(match[1]) : null
		},

		async unifyFederation() {
			const path = this.federationPath()
			this.unifyResult = null
			this.unifyError = ''
			if (!path) { this.unifyError = t('unifyErrorGeneric'); return }
			this.unifying = true
			try {
				const response = await fetch(window.OC.generateUrl('/apps/ifcviewer/unify'), {
					method: 'POST',
					credentials: 'same-origin',
					headers: { requesttoken: window.OC?.requestToken || '', 'Content-Type': 'application/json' },
					body: JSON.stringify({ path }),
				})
				const data = await response.json().catch(() => ({}))
				if (!response.ok || !data.ok) {
					const known = ['exists', 'notInstalled', 'busy', 'timeout', 'missingModel', 'tooLarge', 'notWritable']
					const key = known.includes(data.error) ? 'unifyError_' + data.error : 'unifyErrorGeneric'
					this.unifyError = t(key) + (data.name ? ` (${data.name})` : data.file ? ` (${data.file})` : '')
					return
				}
				this.unifyResult = data
			} catch (error) {
				console.error('ifcviewer: unificar', error)
				this.unifyError = t('unifyErrorGeneric')
			} finally {
				this.unifying = false
			}
		},

		openUnified() {
			window.OCA?.Viewer?.open?.({ path: this.unifyResult.path })
		},

		farFormat(value) {
			return Math.round(value).toLocaleString(document.documentElement.lang || undefined)
		},

		answerFarOrigin(accept) {
			const pending = this.farOrigin
			this.farOrigin = null
			pending?.resolve(accept)
		},

		fail(error) {
			if (error?.cancelled) {
				// Cancelado por el usuario: se vuelve a Archivos cerrando el visor de Nextcloud
				this.failed = true
				this.status = t('loadCancelled')
				const viewer = window.OCA?.Viewer
				if (viewer?.close) { this.$nextTick(() => viewer.close()) }
				return
			}
			console.error('Error cargando IFC', error)
			this.failed = true
			this.status = this._loadingEntry && /memory/i.test(String(error?.message ?? error))
				? `${t('loadError')} (${this._loadingEntry}): ${t('outOfMemory')}`
				: t('loadError')
		},

		onTreeNodeSelected(node) {
			this.selectedTreeNode = node
			if (node.virtual) { this.viewer.three.clearSelection(); return }
			this.showProperties(this.viewer.model.getProperties(node.expressID))
			// Un elemento concreto se resalta y la cámara se acerca a él; plantas y demás contenedores no
			const three = this.viewer.three
			if (!node.children?.length && three.isPickable(node.expressID)) {
				three.selectExpressID(node.expressID)
				three.focusExpressID(node.expressID)
			} else {
				three.clearSelection()
			}
		},
	},
}
</script>

<style scoped>
:deep(button.prev),
:deep(button.next) {
	display: none !important;
}

.ifcviewer-layout {
	/* Acento: el color elegido en Nextcloud */
	--ifc-accent: var(--color-primary-element, #00679e);
	--ifc-accent-text: var(--color-primary-element-text, #fff);
	position: relative;
	width: 100%;
	height: 100%;
	overflow: hidden;
}

.ifcviewer-layout.theme-dark {
	--ifc-text: #f0f0f0;
	--ifc-muted: #b4b4b4;
	--ifc-surface: #252525;
	--ifc-border: #444;
	--ifc-surface: color-mix(in srgb, var(--ifc-accent) 9%, #222);
	--ifc-border: color-mix(in srgb, var(--ifc-accent) 30%, #3c3c3c);
	color-scheme: dark;
	background: #202020;
	--color-main-text: var(--ifc-text);
	--color-text-light: var(--ifc-text);
	--color-text-lighter: var(--ifc-muted);
	--color-text-maxcontrast: var(--ifc-muted);
	--color-main-background: var(--ifc-surface);
	--color-background-hover: color-mix(in srgb, var(--ifc-text) 8%, var(--ifc-surface));
	--color-background-dark: color-mix(in srgb, var(--ifc-text) 8%, var(--ifc-surface));
	--color-background-darker: color-mix(in srgb, var(--ifc-text) 14%, var(--ifc-surface));
	--color-border: var(--ifc-border);
	--color-border-dark: var(--ifc-border);
	--color-border-maxcontrast: var(--ifc-muted);
	--icon-triangle-s-dark: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23f0f0f0' d='M7 10l5 5 5-5z'/%3E%3C/svg%3E");
	color: var(--ifc-text);
}

.ifcviewer-layout.theme-light {
	--ifc-text: #1f2328;
	--ifc-muted: #555e68;
	--ifc-surface: #fff;
	--ifc-border: #d5d9de;
	--ifc-surface: color-mix(in srgb, var(--ifc-accent) 5%, #fff);
	--ifc-border: color-mix(in srgb, var(--ifc-accent) 25%, #dcdfe3);
	color-scheme: light;
	background: #eef1f4;
	--color-main-text: var(--ifc-text);
	--color-text-light: var(--ifc-text);
	--color-text-lighter: var(--ifc-muted);
	--color-text-maxcontrast: var(--ifc-muted);
	--color-main-background: var(--ifc-surface);
	--color-background-hover: color-mix(in srgb, var(--ifc-text) 8%, var(--ifc-surface));
	--color-background-dark: color-mix(in srgb, var(--ifc-text) 8%, var(--ifc-surface));
	--color-background-darker: color-mix(in srgb, var(--ifc-text) 14%, var(--ifc-surface));
	--color-border: var(--ifc-border);
	--color-border-dark: var(--ifc-border);
	--color-border-maxcontrast: var(--ifc-muted);
	--icon-triangle-s-dark: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%231f2328' d='M7 10l5 5 5-5z'/%3E%3C/svg%3E");
	color: var(--ifc-text);
}

.ifcviewer-layout :deep(h2),
.ifcviewer-layout :deep(h3),
.ifcviewer-layout :deep(h4) {
	color: var(--ifc-text);
}

.ifcviewer-layout.theme-dark .ifcviewer-modal-card :deep(a) {
	color: color-mix(in srgb, var(--ifc-accent) 55%, #fff);
}

.ifcviewer-root {
	position: absolute;
	inset: 0;
	overflow: hidden;
}

.dropdown {
	position: absolute;
	z-index: 2;
	top: 12px;
	box-sizing: border-box;
	display: flex;
	flex-direction: column;
	width: 130px;
	max-height: calc(100% - 24px);
	border: 1px solid var(--ifc-border);
	border-radius: 10px;
	background: var(--ifc-surface);
	color: var(--ifc-text);
	overflow: hidden;
}

.dropdown.open {
	width: 240px;
}

.dropdown-tree { left: 12px; }
.ifcviewer-layout .tool-help { bottom: calc(max(12px, env(safe-area-inset-bottom)) + 312px); }
.ifcviewer-layout .tool-help.tool-help-fed { bottom: calc(max(12px, env(safe-area-inset-bottom)) + 364px); }
.ifcviewer-layout .credits-button {
	position: absolute;
	z-index: 1;
	right: 64px;
	bottom: max(12px, env(safe-area-inset-bottom));
	display: flex;
	align-items: center;
	justify-content: center;
	width: 44px;
	height: 44px;
	min-height: 44px;
	margin: 0;
	padding: 0;
	border: 1px solid var(--ifc-border);
	border-radius: 50%;
	background: var(--ifc-surface);
	color: var(--ifc-text);
	cursor: pointer;
}
.ifcviewer-layout .credits-button:hover { color: #e53935; }
.credits-card, .deck-card { max-height: 85%; overflow: auto; }
.deck-field { display: block; margin: 8px 0; }
.deck-field span { display: block; font-size: .85em; opacity: .75; margin-bottom: 2px; }
.deck-field select, .deck-field input { width: 100%; box-sizing: border-box; }
.deck-mode { margin: 8px 0; font-size: .92em; }
.deck-mode label { display: block; }
.deck-soon { opacity: .5; }
.deck-comments { max-height: 160px; overflow: auto; margin: 8px 0; padding: 4px 6px; border: 1px solid var(--ifc-border, rgba(128,128,128,.4)); border-radius: 6px; }
.deck-comments .tool-check { display: flex; gap: 6px; align-items: flex-start; margin: 4px 0; }
.deck-done { color: #43a047; font-weight: 600; text-align: center; margin: 10px 0; }
.ifcviewer-layout a.deck-open {
	display: block;
	margin: 6px 0 10px;
	padding: 11px 12px;
	border-radius: 8px;
	background: #43a047;
	color: #fff;
	font-weight: 600;
	text-align: center;
	text-decoration: none;
}
.ifcviewer-layout a.deck-open:hover { filter: brightness(1.1); }
.ifcviewer-layout .deck-close { display: block; width: 100%; }
.ifcviewer-layout .tool-actions button.deck-primary:not(:disabled) { background: var(--ifc-accent); border-color: var(--ifc-accent); color: var(--ifc-accent-text); font-weight: 600; }
.inc-badges { display: flex; flex-wrap: wrap; gap: 3px; margin: 3px 0; }
.inc-badge { padding: 0 7px; border-radius: 8px; border: 1px solid var(--ifc-border); font-size: .72em; }
.inc-badge.done { background: #43a047; border-color: #43a047; color: #fff; }
.inc-badge.prio-high { background: #e53935; border-color: #e53935; color: #fff; }
.inc-badge.prio-medium { background: #fb8c00; border-color: #fb8c00; color: #fff; }
.inc-badge.prio-low { background: #fdd835; border-color: #fdd835; color: #222; }
.comment-public { font-size: .72em; font-weight: 600; opacity: .8; }
.inc-badge.label { opacity: .8; font-style: italic; }
.inc-draft-row { display: flex; gap: 6px; margin: 6px 0; }
.inc-draft-row select { flex: 1; min-width: 0; }
.inc-filter { width: 100%; box-sizing: border-box; margin: 4px 0; }
.comment-deck { display: inline-block; margin: 2px 0; padding: 1px 7px; border-radius: 8px; background: #0082c9; color: #fff; font-size: .75em; font-weight: 600; }
.credits-list { margin: 8px 0 12px; padding: 0; list-style: none; }
.credits-list li { margin: 0 0 8px; line-height: 1.35; }
.credits-list a { color: var(--ifc-accent); font-weight: 600; }
.credits-license { margin-left: 6px; opacity: .65; font-size: .85em; }
.credits-what { display: block; opacity: .85; font-size: .92em; }
.tool-help-mark { font-size: 20px; font-weight: 700; line-height: 1; }
.ifcviewer-notice {
	position: absolute;
	z-index: 25;
	left: 50%;
	bottom: 70px;
	transform: translateX(-50%);
	max-width: min(520px, 90%);
	padding: 10px 16px;
	border: 1px solid var(--ifc-border);
	border-radius: 10px;
	background: var(--ifc-surface);
	color: var(--ifc-text);
	box-shadow: 0 6px 24px rgba(0, 0, 0, .35);
	cursor: pointer;
}
.ifcviewer-tour {
	position: absolute;
	inset: 0;
	z-index: 40;
}
.tour-highlight {
	position: absolute;
	border: 2px solid var(--ifc-accent);
	border-radius: 12px;
	box-shadow: 0 0 0 9999px rgba(0, 0, 0, .6);
	pointer-events: none;
}
.ifcviewer-tour:not(:has(.tour-highlight)) { background: rgba(0, 0, 0, .6); }
.tour-card {
	position: absolute;
	left: 50%;
	transform: translateX(-50%);
	width: min(380px, 90%);
	box-sizing: border-box;
	padding: 14px 16px;
	border: 1px solid var(--ifc-border);
	border-radius: 12px;
	background: var(--ifc-surface);
	color: var(--ifc-text);
	box-shadow: 0 8px 30px rgba(0, 0, 0, .45);
}
.tour-card-top { top: 70px; }
.tour-card-bottom { bottom: 70px; }
.tour-card h3 { margin: 0 0 6px; }
.tour-card p { margin: 0 0 12px; line-height: 1.45; }
.tour-actions { display: flex; align-items: center; gap: 8px; }
.tour-count { margin-right: auto; opacity: .7; }
.ifcviewer-layout .tour-next {
	border-color: var(--ifc-accent);
	background: var(--ifc-accent);
	color: var(--ifc-accent-text);
	font-weight: 600;
}
/* Archivo: arriba, centrado */
.dropdown-file {
	left: 50%;
	margin-left: -65px;
	width: 130px;
}
.dropdown-file.open {
	margin-left: -150px;
	width: 300px;
}
.file-item {
	width: 100%;
	margin: 0 0 6px;
	text-align: left;
}
.file-error { color: #ef5350; margin: 6px 0 0; }
.file-result { text-align: center; }
.file-done-title { display: flex; align-items: center; justify-content: center; gap: 6px; margin: 4px 0 0; font-size: 1.1em; font-weight: 600; color: #43a047; }
.file-done-name { margin: 2px 0 14px; word-break: break-word; }
.ifcviewer-layout .file-item.file-item-done {
	margin: 0 0 16px;
	text-align: center;
	border-color: #43a047;
	background: #43a047;
	color: #fff;
	font-weight: 600;
}
.ifcviewer-layout .file-link {
	display: block;
	width: 100%;
	margin: 12px 0 0;
	border: 0;
	background: transparent;
	color: var(--ifc-text);
	opacity: .7;
	text-decoration: underline;
	cursor: pointer;
}
.file-warn-title { margin: 8px 0 4px; font-weight: 600; }
.file-warnings { margin: 0; padding-left: 18px; }
.file-warnings li { margin: 2px 0; }
.dropdown-file .hint { margin: 4px 0 0; opacity: .75; font-size: .9em; }
.dropdown-props { right: 12px; }

.export-row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 4px 6px;
	margin: 6px 0;
	font-size: .85em;
}

.export-row span {
	color: var(--ifc-muted);
}

.ifcviewer-layout .export-row button {
	min-height: 0;
	margin: 0;
	padding: 3px 8px;
	border: 1px solid var(--ifc-border);
	border-radius: 7px;
	background: transparent;
	color: var(--ifc-text);
	font-size: .95em;
	cursor: pointer;
}

.ifcviewer-layout .export-row button:hover:not(:disabled) {
	border-color: var(--ifc-accent);
}

.ifcviewer-layout .export-row button:disabled {
	opacity: .4;
	cursor: default;
}

.export-visible {
	margin-top: 10px;
	padding-top: 8px;
	border-top: 1px solid var(--ifc-border);
}

/* Herramientas (medir, cortar): columna de botones sobre la brújula */
.ifcviewer-layout .tool-button {
	position: absolute;
	z-index: 1;
	right: 12px;
	display: flex;
	align-items: center;
	justify-content: center;
	width: 44px;
	height: 44px;
	min-height: 44px;
	margin: 0;
	padding: 0;
	border: 1px solid var(--ifc-border);
	border-radius: 50%;
	background: var(--ifc-surface);
	color: var(--ifc-text);
	cursor: pointer;
}

.ifcviewer-layout .tool-measure { bottom: calc(max(12px, env(safe-area-inset-bottom)) + 104px); }
.ifcviewer-layout .tool-section { bottom: calc(max(12px, env(safe-area-inset-bottom)) + 156px); }
.ifcviewer-layout .tool-comments { bottom: calc(max(12px, env(safe-area-inset-bottom)) + 208px); }
.ifcviewer-layout .tool-federation { bottom: calc(max(12px, env(safe-area-inset-bottom)) + 260px); }
.ifcviewer-layout .tool-clashes { bottom: calc(max(12px, env(safe-area-inset-bottom)) + 312px); }

.ifcviewer-layout .tool-button.active {
	border-color: var(--ifc-accent);
	background: var(--ifc-accent);
	color: var(--ifc-accent-text);
}

.tool-dot {
	position: absolute;
	top: 5px;
	right: 5px;
	width: 8px;
	height: 8px;
	border-radius: 50%;
	background: #ff6d00;
}

.ifcviewer-layout .tool-panel {
	position: absolute;
	z-index: 2;
	right: 64px;
	bottom: calc(max(12px, env(safe-area-inset-bottom)) + 104px);
	box-sizing: border-box;
	width: min(250px, calc(100vw - 80px));
	padding: 10px 12px;
	border: 1px solid var(--ifc-border);
	border-radius: 10px;
	background: var(--ifc-surface);
	color: var(--ifc-text);
	font-size: .9em;
}

.ifcviewer-layout .tool-panel-section {
	bottom: calc(max(12px, env(safe-area-inset-bottom)) + 156px);
}

.ifcviewer-layout .tool-panel h3 {
	margin: 0 0 6px;
	padding: 0 0 3px;
	border-bottom: 2px solid var(--ifc-accent);
	font-size: .85em;
	text-transform: uppercase;
	letter-spacing: .05em;
}

.ifcviewer-layout .tool-panel-comments {
	bottom: calc(max(12px, env(safe-area-inset-bottom)) + 208px);
	width: min(310px, calc(100vw - 80px));
	max-height: calc(100% - 260px);
	overflow-y: auto;
}

.ifcviewer-layout .tool-panel-clashes {
	bottom: calc(max(12px, env(safe-area-inset-bottom)) + 312px);
	width: min(330px, calc(100vw - 80px));
	max-height: calc(100% - 350px);
	overflow-y: auto;
}

.clash-field { display: block; margin: 4px 0; font-size: .85em; color: var(--ifc-muted); }
.ifcviewer-layout .clash-field select,
.ifcviewer-layout .clash-field input {
	display: block;
	box-sizing: border-box;
	width: 100%;
	margin: 2px 0 0;
	padding: 4px 6px;
	border: 1px solid var(--ifc-border);
	border-radius: 7px;
	background: transparent;
	color: var(--ifc-text);
	font: inherit;
}
.ifcviewer-layout .clash-open { width: 26px; }
.comment-num.clash-num { position: static; background: #d32f2f; }
.clash-dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 2px; }
.clash-dot-a { background: #ff6d00; }
.clash-dot-b { background: #00acc1; }
.clash-state { display: inline-block; margin: 2px 0; padding: 0 6px; border-radius: 8px; background: #ff6d00; color: #fff; font-size: .75em; font-weight: 600; }
.clash-state.resolved { background: #4caf50; }
.clash-file { color: var(--ifc-muted); font-weight: 400; }

.ifcviewer-layout .tool-panel-federation {
	bottom: calc(max(12px, env(safe-area-inset-bottom)) + 260px);
	width: min(310px, calc(100vw - 80px));
	max-height: calc(100% - 300px);
	overflow-y: auto;
}

.fed-list { margin: 4px 0; padding: 0; list-style: none; }
.ifcviewer-layout .fed-name { margin-top: 4px; }

.comment-thumb {
	display: block;
	width: 100%;
	border-radius: 6px;
	border: 1px solid var(--ifc-border);
}

.ifcviewer-layout .comment-text {
	box-sizing: border-box;
	width: 100%;
	margin: 6px 0 0;
	padding: 6px 8px;
	border: 1px solid var(--ifc-border);
	border-radius: 7px;
	background: transparent;
	color: var(--ifc-text);
	font: inherit;
	resize: vertical;
}

.comment-error { color: #d33; }

.comment-list {
	margin: 6px 0 0;
	padding: 0;
	list-style: none;
}

.comment-list li {
	display: flex;
	gap: 8px;
	padding: 7px 4px;
	border-top: 1px solid var(--ifc-border);
	border-radius: 6px;
}

.comment-list li.active { background: color-mix(in srgb, var(--ifc-accent) 16%, transparent); }
.comment-list li.resolved { opacity: .6; }

.ifcviewer-layout .comment-open {
	position: relative;
	flex: none;
	width: 74px;
	min-height: 0;
	margin: 0;
	padding: 0;
	border: 0;
	background: transparent;
	cursor: pointer;
}

.comment-num,
.ifc-pin {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	box-sizing: border-box;
	min-width: 20px;
	height: 20px;
	padding: 0 5px;
	border-radius: 10px;
	background: #ff6d00;
	color: #fff;
	font: 700 11px/1 system-ui, sans-serif;
}

.comment-num {
	position: absolute;
	top: 3px;
	left: 3px;
}

.comment-body { min-width: 0; flex: 1; }
.comment-meta { color: var(--ifc-muted); font-size: .8em; }
.comment-element { font-size: .8em; font-weight: 600; overflow-wrap: anywhere; }
.comment-content { margin: 2px 0 4px; white-space: pre-wrap; overflow-wrap: anywhere; }

.comment-actions { display: flex; flex-wrap: wrap; gap: 4px; }

.ifcviewer-layout .comment-actions button {
	min-height: 0;
	margin: 0;
	padding: 2px 7px;
	border: 1px solid var(--ifc-border);
	border-radius: 6px;
	background: transparent;
	color: var(--ifc-text);
	font-size: .8em;
	cursor: pointer;
}

.comment-actions button:disabled { opacity: .4; }

.tool-hint,
.tool-count {
	margin: 4px 0;
}

.tool-hint { color: var(--ifc-muted); }

.tool-actions,
.tool-axes {
	display: flex;
	flex-wrap: wrap;
	gap: 4px;
	margin: 6px 0;
}

.ifcviewer-layout .tool-actions button,
.ifcviewer-layout .tool-axes button {
	flex: 1;
	min-height: 0;
	margin: 0;
	padding: 5px 6px;
	border: 1px solid var(--ifc-border);
	border-radius: 7px;
	background: transparent;
	color: var(--ifc-text);
	font-size: .85em;
	line-height: 1.15;
	cursor: pointer;
}

.ifcviewer-layout .tool-actions button:disabled {
	opacity: .4;
	cursor: default;
}

.ifcviewer-layout .tool-axes button.active {
	border-color: var(--ifc-accent);
	background: var(--ifc-accent);
	color: var(--ifc-accent-text);
}

.ifcviewer-layout .tool-check {
	display: flex;
	align-items: center;
	gap: 6px;
	min-height: 0;
	margin: 6px 0;
}

.ifcviewer-layout .tool-check input[type='checkbox'] {
	flex: none;
	width: 16px;
	height: 16px;
	min-height: 0;
	margin: 0;
	accent-color: var(--ifc-accent);
}

.ifcviewer-layout .tool-slider {
	display: block;
	margin: 8px 0;
}

.ifcviewer-layout .tool-slider input {
	width: 100%;
	margin: 4px 0 0;
	accent-color: var(--ifc-accent);
}

/* Visibilidad: abajo, a la derecha de Vistas, se despliega hacia arriba */
.dropdown-vis {
	top: auto;
	bottom: max(12px, env(safe-area-inset-bottom));
	left: 150px;
	flex-direction: column-reverse;
	width: 150px;
}

.dropdown-vis.open {
	width: 300px;
}

.dropdown-vis .chevron {
	transform: translateY(2px) rotate(225deg);
}

.dropdown-vis.open .chevron {
	transform: translateY(-2px) rotate(45deg);
}

.vis-dot {
	display: inline-block;
	width: 7px;
	height: 7px;
	margin-left: 6px;
	border-radius: 50%;
	background: var(--ifc-accent);
	vertical-align: middle;
}

.vis-actions {
	display: grid;
	grid-template-columns: repeat(3, 1fr);
	gap: 4px;
}

.ifcviewer-layout .vis-actions button,
.ifcviewer-layout .vis-bulk button,
.ifcviewer-layout .vis-tabs button,
.ifcviewer-layout .vis-only {
	min-height: 0;
	margin: 0;
	padding: 5px 6px;
	border: 1px solid var(--ifc-border);
	border-radius: 7px;
	background: transparent;
	color: var(--ifc-text);
	font-size: .78em;
	line-height: 1.15;
	cursor: pointer;
}

.ifcviewer-layout .vis-actions button:hover:not(:disabled),
.ifcviewer-layout .vis-bulk button:hover,
.ifcviewer-layout .vis-only:hover {
	border-color: var(--ifc-accent);
}

.ifcviewer-layout .vis-actions button:disabled {
	opacity: .4;
	cursor: default;
}

.ifcviewer-layout .vis-ghost {
	min-height: 0;
	display: flex;
	align-items: center;
	gap: 6px;
	margin: 8px 0 6px;
	font-size: .85em;
}

.vis-tabs {
	display: flex;
	gap: 4px;
	margin: 6px 0;
}

.ifcviewer-layout .vis-tabs button {
	flex: 1;
}

.ifcviewer-layout .vis-tabs button.active {
	border-color: var(--ifc-accent);
	background: var(--ifc-accent);
	color: var(--ifc-accent-text);
}

.vis-bulk {
	display: flex;
	gap: 4px;
	margin-bottom: 4px;
}

.vis-list {
	margin: 0;
	padding: 0;
	max-height: 38vh;
	overflow-y: auto;
	list-style: none;
}

.vis-list li {
	margin: 0;
	display: flex;
	align-items: center;
	gap: 4px;
}

.ifcviewer-layout .vis-list label {
	min-height: 0;
	margin: 0;
	display: flex;
	flex: 1;
	min-width: 0;
	align-items: center;
	gap: 6px;
	padding: 3px 0;
	cursor: pointer;
}

.vis-name {
	flex: 1;
	min-width: 0;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.vis-count {
	color: var(--ifc-muted);
	font-size: .8em;
}

.ifcviewer-layout .vis-only {
	padding: 2px 6px;
	font-size: .72em;
}

.ifcviewer-layout .tree-search {
	box-sizing: border-box;
	width: 100%;
	min-height: 0;
	margin: 0 0 8px;
	padding: 6px 8px;
	border: 1px solid var(--ifc-border);
	border-radius: 7px;
	background: transparent;
	color: var(--ifc-text);
	font-size: .9em;
}

.ifcviewer-layout .vis-list input[type='checkbox'],
.ifcviewer-layout .vis-ghost input[type='checkbox'] {
	flex: none;
	width: 16px;
	height: 16px;
	min-height: 0;
	margin: 0;
	accent-color: var(--ifc-accent);
}

/* Vistas: abajo a la izquierda, se despliega hacia arriba */
.dropdown-views {
	top: auto;
	bottom: max(12px, env(safe-area-inset-bottom));
	left: 12px;
	flex-direction: column-reverse;
	width: 130px;
}

.dropdown-views.open {
	width: 264px;
}

.dropdown-views .chevron {
	transform: translateY(2px) rotate(225deg);
}

.dropdown-views.open .chevron {
	transform: translateY(-2px) rotate(45deg);
}

.views-grid {
	display: grid;
	grid-template-columns: repeat(4, 1fr);
	gap: 4px;
}

.ifcviewer-layout .view-button {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 2px;
	min-height: 0;
	margin: 0;
	padding: 6px 2px 4px;
	border: 1px solid transparent;
	border-radius: 8px;
	background: transparent;
	color: var(--ifc-text);
	font-size: .68em;
	line-height: 1.1;
	overflow: hidden;
	text-overflow: ellipsis;
	cursor: pointer;
}

.ifcviewer-layout .view-button:hover,
.ifcviewer-layout .view-button:focus-visible {
	border-color: var(--ifc-accent);
	background: color-mix(in srgb, var(--ifc-accent) 14%, transparent);
	outline: none;
}

.ifcviewer-layout .dropdown-toggle {
	flex: none;
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	box-sizing: border-box;
	width: 100%;
	min-height: 34px;
	margin: 0;
	padding: 0 12px;
	border: 0;
	border-radius: 0;
	background: transparent;
	color: var(--ifc-text);
	font-weight: 600;
	text-align: left;
	cursor: pointer;
}

.ifcviewer-layout .dropdown.open .dropdown-toggle {
	background: var(--ifc-accent);
	color: var(--ifc-accent-text);
}

.ifcviewer-layout .dropdown-toggle:focus-visible,
.ifcviewer-layout .theme-button:focus-visible {
	outline: 2px solid var(--ifc-accent);
	outline-offset: -4px;
}

.chevron {
	flex: none;
	width: 7px;
	height: 7px;
	border: solid currentColor;
	border-width: 0 2px 2px 0;
	transform: translateY(-2px) rotate(45deg);
	transition: transform .15s;
}

.dropdown.open .chevron {
	transform: translateY(2px) rotate(225deg);
}

.dropdown-body {
	min-height: 0;
	overflow: auto;
	padding: 8px 10px 10px;
}

.ifcviewer-layout .dropdown-body dl {
	display: block;
	margin: 0;
}

.ifcviewer-layout .dropdown-body dt {
	display: block;
	float: none;
	width: auto;
	padding: 0;
	text-align: left;
	font-size: .8em;
	line-height: 1.3;
	color: var(--ifc-muted);
}

.ifcviewer-layout .dropdown-body dd {
	display: block;
	float: none;
	width: auto;
	margin: 0 0 10px;
	padding: 0;
	text-align: left;
	line-height: 1.35;
	overflow-wrap: anywhere;
}

.ifcviewer-layout .dropdown-body h4 {
	margin: 12px 0 6px;
	padding: 0 0 3px;
	border-bottom: 2px solid var(--ifc-accent);
	font-size: .8em;
	font-weight: 700;
	text-transform: uppercase;
	letter-spacing: .05em;
	color: var(--ifc-text);
}

.discipline {
	margin: 0;
	font-weight: 600;
	overflow-wrap: anywhere;
}

.ifcviewer-layout .dropdown-body summary {
	display: flex;
	align-items: center;
	gap: 6px;
	cursor: pointer;
	padding: 4px 0;
	font-weight: 600;
	list-style: none;
}

.ifcviewer-layout .dropdown-body summary::-webkit-details-marker {
	display: none;
}

/* Misma flecha que el árbol de Estructura */
.ifcviewer-layout .dropdown-body summary::before {
	content: '';
	flex: none;
	box-sizing: border-box;
	width: 6px;
	height: 6px;
	margin: 0 5px;
	border: solid currentColor;
	border-width: 0 1.5px 1.5px 0;
	opacity: .75;
	transform: rotate(-45deg);
	transition: transform .12s;
}

.ifcviewer-layout .dropdown-body details[open] > summary::before {
	transform: rotate(45deg);
}

.others {
	margin-top: 10px;
	padding-top: 6px;
	border-top: 1px solid var(--ifc-border);
}

.pset {
	margin-left: 6px;
}

.pset summary {
	font-weight: 400;
	color: var(--ifc-muted);
}

.empty {
	margin: 0;
	color: var(--ifc-muted);
}

.ifcviewer-layout .compass {
	position: absolute;
	z-index: 1;
	right: 12px;
	bottom: calc(max(12px, env(safe-area-inset-bottom)) + 52px);
	width: 44px;
	height: 44px;
	border-radius: 50%;
	background: var(--ifc-surface);
	color: var(--ifc-text);
	cursor: pointer;
}
.ifcviewer-layout .compass:hover { filter: brightness(1.25); }

.compass-ring {
	fill: none;
	stroke: var(--ifc-border);
	stroke-width: 1;
}

.compass-north {
	fill: var(--ifc-accent);
}

.compass-south {
	fill: var(--ifc-muted);
	opacity: .55;
}

.compass-label {
	fill: var(--ifc-text);
	font: 700 6.5px/1 var(--font-face, system-ui, sans-serif);
}

.ifcviewer-layout .theme-button {
	position: absolute;
	z-index: 1;
	right: 12px;
	bottom: max(12px, env(safe-area-inset-bottom));
	display: flex;
	align-items: center;
	justify-content: center;
	width: 44px;
	height: 44px;
	min-height: 44px;
	margin: 0;
	padding: 0;
	border: 1px solid var(--ifc-border);
	border-radius: 50%;
	background: var(--ifc-surface);
	color: var(--ifc-text);
	cursor: pointer;
}

.ifcviewer-status {
	position: absolute;
	left: 50%;
	top: 50%;
	transform: translate(-50%, -50%);
	width: min(280px, 80%);
	text-align: center;
	color: var(--ifc-text);
}

.ifcviewer-modal {
	position: absolute;
	inset: 0;
	z-index: 30;
	display: flex;
	align-items: center;
	justify-content: center;
	background: rgba(0, 0, 0, .55);
}
.ifcviewer-modal-card {
	width: min(440px, 90%);
	padding: 16px 18px;
	border: 1px solid var(--ifc-border);
	border-radius: 12px;
	background: var(--ifc-surface);
	color: var(--ifc-text);
	box-shadow: 0 8px 30px rgba(0, 0, 0, .4);
}
.ifcviewer-modal-card h3 { margin: 0 0 8px; }
.ifcviewer-modal-card p { margin: 6px 0; line-height: 1.4; }
.far-coords { display: block; margin-top: 4px; color: var(--ifc-muted); font-variant-numeric: tabular-nums; }

.bar {
	margin-top: 10px;
	height: 6px;
	border-radius: 3px;
	background: var(--ifc-border);
	overflow: hidden;
}

.bar-fill {
	height: 100%;
	background: var(--ifc-accent);
	transition: width .2s;
}

.bar-fill.indeterminate {
	width: 40%;
	animation: slide 1.2s ease-in-out infinite alternate;
}

@keyframes slide {
	to { margin-left: 60%; }
}

@media (max-width: 899px), (max-height: 499px) {
	.dropdown,
	.dropdown.open {
		width: calc(50% - 16px);
		max-width: 140px;
		overflow: visible;
	}

	.ifcviewer-layout .dropdown-toggle {
		border-radius: 9px;
	}

	.dropdown-body {
		position: absolute;
		top: 42px;
		box-sizing: border-box;
		width: min(280px, calc(100vw - 24px));
		max-height: 50vh;
		border: 1px solid var(--ifc-border);
		border-radius: 10px;
		background: var(--ifc-surface);
	}

	.dropdown-tree .dropdown-body { left: -1px; }
	.dropdown-props .dropdown-body { right: -1px; }

	.dropdown-views,
	.dropdown-views.open {
		width: calc(50% - 16px);
		max-width: 140px;
	}

	/* En pantallas pequeñas Visibilidad se coloca encima de Vistas */
	.dropdown-vis,
	.dropdown-vis.open {
		left: 12px;
		bottom: calc(max(12px, env(safe-area-inset-bottom)) + 46px);
		width: calc(50% - 16px);
		max-width: 140px;
	}

	.dropdown-vis .dropdown-body {
		top: auto;
		bottom: 42px;
		left: -1px;
		width: min(300px, calc(100vw - 24px));
		max-height: none;
	}

	.dropdown-views .dropdown-body {
		top: auto;
		bottom: 42px;
		left: -1px;
		width: min(264px, calc(100vw - 24px));
		max-height: none;
	}
}
</style>

<style>
/* Visor de Nextcloud: sin el botón de pase de diapositivas, que saltaría a otros IFC de la carpeta */
body.ifcviewer-open .modal-header .play-pause-icons {
	display: none !important;
}

.ifc-measure-layer {
	position: absolute;
	inset: 0;
	overflow: hidden;
	pointer-events: none;
}

.ifc-measure-label {
	position: absolute;
	top: 0;
	left: 0;
	display: flex;
	flex-direction: column;
	align-items: center;
	padding: 2px 7px;
	border: 1px solid #ff6d00;
	border-radius: 6px;
	background: rgba(20, 20, 20, .82);
	color: #fff;
	font: 600 12px/1.25 system-ui, sans-serif;
	white-space: nowrap;
}

.ifc-measure-label span {
	font-weight: 400;
	font-size: 10.5px;
	opacity: .85;
}

.ifc-pin-layer {
	position: absolute;
	inset: 0;
	overflow: hidden;
	pointer-events: none;
}

.ifc-pin-layer .ifc-pin {
	position: absolute;
	top: 0;
	left: 0;
	display: flex;
	align-items: center;
	justify-content: center;
	box-sizing: border-box;
	width: 24px;
	min-width: 24px;
	height: 24px;
	min-height: 24px;
	margin: 0;
	padding: 0;
	border-radius: 50% 50% 50% 0;
	background: #ff6d00;
	color: #fff;
	font: 700 11px/1 system-ui, sans-serif;
	border: 2px solid #fff;
	box-shadow: 0 1px 4px rgba(0, 0, 0, .5);
	cursor: pointer;
	pointer-events: auto;
}

.ifc-pin-layer.placing .ifc-pin { pointer-events: none; }
.ifc-pin-layer .ifc-pin.resolved { background: #6b7280; }
.ifc-pin-layer .ifc-pin.clash { background: #d32f2f; }
.ifc-pin-layer .ifc-pin.active { outline: 2px solid #ff6d00; outline-offset: 2px; }
</style>
