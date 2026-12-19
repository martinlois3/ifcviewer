// Identificador global (gid) de un elemento: modelID * SHIFT + expressID local del archivo.
// Así los elementos de varios IFC cargados a la vez no chocan entre sí. Con un solo modelo
// (modelID 0) el gid es el expressID de siempre.
export const SHIFT = 16777216

export function modelOf(gid) {
	return Math.floor(gid / SHIFT)
}

export default class IFCModel {

	constructor(api, modelID, meta = {}) {
		this.api = api
		this.modelID = modelID
		this.name = meta.name ?? ''
		this.discipline = meta.discipline ?? ''
	}

	getID() {
		return this.modelID
	}

	gid(local) {
		return this.modelID * SHIFT + local
	}

	local(gid) {
		return gid - this.modelID * SHIFT
	}

	members() {
		return [this]
	}

	// Entidad IFC a partir de su gid; `expressID` pasa a ser el gid y `localID` el del archivo
	getLine(gid) {
		const entity = this.api.GetLine(this.modelID, this.local(gid))
		if (entity) {
			entity.localID = entity.expressID
			entity.expressID = gid
		}
		return entity
	}

	getProperties(gid) {
		return this.getLine(gid)
	}

	// Lectura con ids locales (referencias internas del propio archivo: relaciones, etc.)
	getLocal(local) {
		return this.api.GetLine(this.modelID, local)
	}

	lineIDsWithType(type) {
		const ids = this.api.GetLineIDsWithType(this.modelID, type)
		const out = []
		for (let i = 0; i < ids.size(); i++) { out.push(ids.get(i)) }
		return out
	}

	// Nombre de clase IFC (IfcWall…) de un tipo numérico
	className(typeCode) {
		return this.api.GetNameFromTypeCode(typeCode) || String(typeCode)
	}

	typeName(gid) {
		return this.api.GetNameFromTypeCode(this.api.GetLineType(this.modelID, this.local(gid))) ?? ''
	}

	propertySets(gid, typeLevel = false) {
		return typeLevel
			? this.api.properties.getPropertySets(this.modelID, this.local(gid), true, true)
			: this.api.properties.getPropertySets(this.modelID, this.local(gid), true)
	}

	fileName() {
		return this.name
	}

	close() {
		this.api.CloseModel(this.modelID)
	}
}
