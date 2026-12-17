const STORAGE_KEY = 'ifcviewer-theme'

// Lee una variable de color de Nextcloud ya resuelta a [r, g, b] (0-255).
export function nextcloudColor(name) {
	const probe = document.createElement('span')
	probe.style.color = `var(${name}, transparent)`
	probe.style.display = 'none'
	document.body.appendChild(probe)
	const match = getComputedStyle(probe).color.match(/[\d.]+/g)
	probe.remove()
	if (!match || (match.length > 3 && Number(match[3]) === 0)) { return null }
	return match.slice(0, 3).map(Number)
}

// Lo que eligió la persona en el botón; si nunca lo ha tocado, el tema de su Nextcloud.
export function initialTheme() {
	try {
		const saved = window.localStorage.getItem(STORAGE_KEY)
		if (saved === 'light' || saved === 'dark') { return saved }
	} catch { /* almacenamiento bloqueado */ }
	const bg = nextcloudColor('--color-main-background')
	if (!bg) { return 'dark' }
	return (0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2]) > 128 ? 'light' : 'dark'
}

export function saveTheme(theme) {
	try { window.localStorage.setItem(STORAGE_KEY, theme) } catch { /* sin persistencia */ }
}
