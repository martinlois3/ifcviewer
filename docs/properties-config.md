# Propiedades por disciplina (`src/config/properties.json`)

El panel **Propiedades** muestra, según la disciplina y la clase IFC del elemento, un conjunto de propiedades
elegidas, y debajo todas las demás agrupadas por conjunto (*Pset*).

- `disciplines`: orden de detección. Cada entrada tiene `match`, una lista de alternativas (OR); dentro de cada
  alternativa, todas las condiciones se cumplen (AND): `pset` (existe ese conjunto), `prop` (existe esa propiedad),
  `system` (expresión regular sobre `TK_ETQ_Sistema`). Gana la primera que coincide; si ninguna, `general`.
- `common`: propiedades de "Identificación", iguales en todas las disciplinas.
- `profiles.<disciplina>.<CLASE_IFC_EN_MAYÚSCULAS | *>`: propiedades de "Características".
  Campo: `p` = `Pset.Propiedad`, `l` = clave en `labels`, y opcionalmente `unit`, `scale` (multiplicador) y `dec` (decimales).
  Los valores 0 o desconocidos no se muestran en "Características".
- `labels` / `names`: textos en `es`, `en` y `gl`.
- `hiddenPsets`: conjuntos que no se listan (datos internos de conexión).

Tras editarlo: `npm run build:prod`.
