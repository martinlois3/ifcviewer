import ViewerApp from '../components/ViewerApp.vue'

export function registerViewer() {

	const handler = {
		id: 'ifcviewer',
		group: '3d',
		mimes: [
			'application/x-step',
			'application/x-ifcfed',
		],
		component: ViewerApp,
	}

	window._oca_viewer_handlers = window._oca_viewer_handlers || []
	window._oca_viewer_handlers.push(handler)
}
