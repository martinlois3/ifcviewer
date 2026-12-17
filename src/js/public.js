import Vue from 'vue'
import ViewerApp from '../components/ViewerApp.vue'

const el = document.getElementById('ifcviewer-public')
if (el) {
	const source = el.dataset.source
	new Vue({
		render: (h) => h('div', { attrs: { id: 'ifcviewer-public' } }, [
			h(ViewerApp, { props: { publicSource: source } }),
		]),
	}).$mount(el)
}
