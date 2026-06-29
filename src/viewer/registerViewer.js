import ViewerApp from '../components/ViewerApp.vue'

export function registerViewer() {

	const handler = {
		id: 'ifcviewer',
		group: '3d',
		mimes: [
			'application/x-step',
		],
		component: ViewerApp,
	}

	window._oca_viewer_handlers = window._oca_viewer_handlers || []
	window._oca_viewer_handlers.push(handler)

	console.log('IFC Viewer handler queued')
}
