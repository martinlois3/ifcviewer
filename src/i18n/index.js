// Textos del visor. El idioma lo pone Nextcloud en <html lang>: el del usuario con sesión
// o, en enlaces públicos, el del navegador. Si no está aquí, se usa inglés.
const messages = {
	en: {
		identification: 'Identification',
		characteristics: 'Characteristics',
		allProperties: 'All properties',
		yes: 'Yes',
		no: 'No',
		structure: 'Structure',
		properties: 'Properties',
		selectElement: 'Select an IFC element in the model to see its properties.',
		name: 'Name',
		ifcType: 'IFC type',
		objectType: 'Object type',
		tag: 'Tag',
		predefinedType: 'Predefined type',
		description: 'Description',
		loading: 'Loading model…',
		downloading: 'Downloading model…',
		preparing: 'Preparing the 3D view…',
		loadError: 'The model could not be loaded.',
		lightTheme: 'Switch to light theme',
		darkTheme: 'Switch to dark theme',
	},
	es: {
		identification: 'Identificación',
		characteristics: 'Características',
		allProperties: 'Todas las propiedades',
		yes: 'Sí',
		no: 'No',
		structure: 'Estructura',
		properties: 'Propiedades',
		selectElement: 'Selecciona un elemento IFC del modelo para ver sus propiedades.',
		name: 'Nombre',
		ifcType: 'Tipo IFC',
		objectType: 'Tipo de objeto',
		tag: 'Etiqueta',
		predefinedType: 'Tipo predefinido',
		description: 'Descripción',
		loading: 'Cargando modelo…',
		downloading: 'Descargando modelo…',
		preparing: 'Preparando el 3D…',
		loadError: 'No se ha podido cargar el modelo.',
		lightTheme: 'Cambiar a tema claro',
		darkTheme: 'Cambiar a tema oscuro',
	},
	gl: {
		identification: 'Identificación',
		characteristics: 'Características',
		allProperties: 'Todas as propiedades',
		yes: 'Si',
		no: 'Non',
		structure: 'Estrutura',
		properties: 'Propiedades',
		selectElement: 'Selecciona un elemento IFC do modelo para ver as súas propiedades.',
		name: 'Nome',
		ifcType: 'Tipo IFC',
		objectType: 'Tipo de obxecto',
		tag: 'Etiqueta',
		predefinedType: 'Tipo predefinido',
		description: 'Descrición',
		loading: 'Cargando modelo…',
		downloading: 'Descargando modelo…',
		preparing: 'Preparando o 3D…',
		loadError: 'Non se puido cargar o modelo.',
		lightTheme: 'Cambiar a tema claro',
		darkTheme: 'Cambiar a tema escuro',
	},
}

function currentMessages() {
	const lang = (document.documentElement.lang || 'en').toLowerCase().split(/[-_]/)[0]
	return messages[lang] || messages.en
}

export function t(key) {
	return currentMessages()[key] ?? messages.en[key] ?? key
}
