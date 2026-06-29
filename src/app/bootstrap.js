import { registerViewer } from '../viewer/registerViewer'

export function bootstrap() {
	console.log('IFC Viewer bootstrap initialized')

	registerViewer()
}
