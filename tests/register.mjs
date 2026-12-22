import { register } from 'node:module'

register('./loader.mjs', import.meta.url)
globalThis.document = { documentElement: { lang: 'es' } }
