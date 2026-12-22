// Permite a Node resolver las importaciones sin extensión que usa webpack.
export async function resolve(specifier, context, next) {
	try {
		return await next(specifier, context)
	} catch (error) {
		if (!specifier.startsWith('.')) { throw error }
		for (const suffix of ['.js', '/index.js']) {
			try { return await next(specifier + suffix, context) } catch { /* probar la siguiente */ }
		}
		throw error
	}
}
