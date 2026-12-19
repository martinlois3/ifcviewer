import { modelOf } from './IFCModel'

// Varios IFC cargados a la vez, con la misma interfaz que IFCModel (los ids son gid)
export default class FederatedModel {

	constructor(models, name = '') {
		this.models = models
		this.name = name
		this.byModelID = new Map(models.map((m) => [m.modelID, m]))
	}

	members() {
		return this.models
	}

	of(gid) {
		return this.byModelID.get(modelOf(gid))
	}

	getLine(gid) { return this.of(gid)?.getLine(gid) }

	getProperties(gid) { return this.getLine(gid) }

	propertySets(gid, typeLevel = false) { return this.of(gid).propertySets(gid, typeLevel) }

	className(typeCode) { return this.models[0].className(typeCode) }

	typeName(gid) { return this.of(gid)?.typeName(gid) ?? '' }

	fileName(gid) { return this.of(gid)?.name ?? '' }

	disciplineOf(gid) { return this.of(gid)?.discipline ?? '' }

	close() { this.models.forEach((m) => m.close()) }
}
