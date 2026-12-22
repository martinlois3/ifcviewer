# Changelog

## 0.22.0

- Exportar las incidencias a BCF 2.1 (`.bcf`), con estado, prioridad, respuestas, vista de cámara, elementos afectados y captura. Se guarda junto al modelo sin sobrescribir.

## 0.21.1

- Corregidos los colores cuando el tema del visor (claro u oscuro) no coincide con el de Nextcloud: títulos, desplegables y ventanas emergentes.

## 0.21.0

- Seguridad: los comentarios se guardan en la base de datos y ya no en un archivo junto al modelo, que se podía descargar al compartir una carpeta por enlace. Los archivos antiguos se importan al abrir el modelo (o todos con `occ ifcviewer:import-comments`) y van a la papelera. En los enlaces públicos no hay comentarios hasta que el modelo se haya importado.
- Enlace de apoyo al proyecto (Liberapay).
- Compatible con Nextcloud 33 a 35.
- Los comentarios se conservan al mover o renombrar el modelo.

## 0.20.0

- Comentarios desde enlaces públicos sin contraseña, activables por modelo. El visitante solo ve los comentarios hechos desde enlaces (con sus respuestas).
- En enlaces públicos no se ofrece federar, unificar ni detectar colisiones.
- Notificación de Nextcloud al recibir un comentario desde un enlace público.
- Prioridad: baja en amarillo, media en naranja y alta en rojo.

## 0.19.0

- Los tipos de archivo `.ifc` y `.ifcfed` se registran solos al instalar o actualizar la app (y se retiran al desinstalarla).
- Licencia unificada: AGPL-3.0-or-later.
- `info.xml` preparado para la app store: descripciones en inglés, español y gallego, y enlaces al repositorio y a la lista de incidencias.
- README actualizado y aviso de licencias de terceros.

## 0.18.1

- Seguridad: al unificar una federación, las rutas del `.ifcfed` (con «../») ya no pueden salir de la carpeta personal del usuario. Antes, un `.ifcfed` manipulado podía alcanzar IFC de otros usuarios.

## 0.18.0

- Incidencias: los comentarios pasan a ser incidencias con flujo de trabajo, con los mismos campos que los «topics» de BCF 2.1: estado (Abierta, En curso, Resuelta, Cerrada), prioridad (alta, media, baja), tipo (incidencia, colisión, solicitud, tarea, información), responsable (usuario de Nextcloud, con búsqueda), fecha límite, etiquetas e hilo de respuestas. Se ven como etiquetas de colores en la lista y se editan en «Detalles».
- «Listas…»: estados, tipos, prioridades y etiquetas editables por archivo (se guardan en el `.comentarios.json`); cada estado indica si cuenta como resuelto. «Restaurar valores por defecto» vuelve a las listas traducidas.
- Filtro por estado en el panel. Los comentarios anteriores siguen funcionando (resuelto = estado Resuelta).
- Resolver/Reabrir, la sincronización con Deck y las chinchetas usan el estado.
- Nuevo servicio `IncidentModel` (base del futuro exportador/importador BCF).

## 0.17.2

- Deck: corregida la sincronización cuando se marcan casillas en Deck. El editor de Deck reescribe el markdown de la descripción (viñetas `*`, números con barra `1\.`, saltos de línea de Windows) y el visor no las reconocía. Ahora se aceptan esos formatos; si no se encuentra la lista de casillas, el botón «Actualizar desde Deck» lo avisa en vez de decir que todo está al día.
- La etiqueta «Deck» de los comentarios es ahora azul Nextcloud.
- La brújula se puede pulsar: gira la cámara (misma altura y distancia) hasta dejar el norte arriba en pantalla.

## 0.17.1

- Deck: el botón «Abrir tarjeta en Deck» es ahora un botón verde grande, bien visible.
- Varias tarjetas por archivo: en el diálogo se elige «Tarjeta nueva» o «Actualizar» una de las ya enviadas. Para una tarjeta nueva se proponen solo los comentarios que aún no están en ninguna; cada comentario va en una sola tarjeta y lo indica una etiqueta «Deck».
- Sincronización con Deck: las casillas marcadas en Deck resuelven el comentario en el visor (al abrir los comentarios y con el botón «Actualizar desde Deck»), y resolver o reabrir en el visor marca o desmarca la casilla en Deck, conservando lo que se haya editado en la tarjeta. En las casillas manda Deck.

## 0.17.0

- Comentarios → Deck: botón «Enviar a Deck» en el panel de comentarios. Se elige tablero, lista, responsable, fecha límite y qué comentarios incluir; se crea UNA tarjeta cuya descripción es una lista de tareas en markdown (`- [ ]`, y `- [x]` para los resueltos) con enlace al modelo.
- El enlace con la tarjeta se guarda junto a los comentarios: al volver a enviar se actualiza la misma tarjeta en lugar de crear otra.
- Solo sentido visor → Deck (la lectura inversa y las capturas por comentario quedan para una segunda fase).

## 0.16.0

- Icono de guardado de «IFC unificado» más minimalista: círculo con marca en trazo fino, en verde.
- Botón con un corazón junto al de tema: créditos y agradecimiento a los proyectos de código abierto usados (IfcOpenShell, web-ifc, Three.js, three-mesh-bvh, Vue, Nextcloud) y al ecosistema openBIM. Añadido al tutorial.

## 0.15.3

- Corrige los atascos y los IFC rotos al cargar federaciones (`out of memory` de WebAssembly): Nextcloud Viewer monta también los visores de los archivos vecinos y cada uno cargaba sus IFC en la misma memoria compartida. Ahora un visor no carga su modelo hasta ser el activo.
- Al cerrar el visor se cierran los modelos en web-ifc y se libera su memoria (antes se acumulaba al abrir y cerrar archivos).

## 0.15.2

- Unificar IFC: si ya existe `Nombre (unificado).ifc` se crea `Nombre (unificado) (1).ifc`, `(2)`... en lugar de dar error.
- Rendimiento: el visor solo dibuja cuando hay actividad (ratón, teclado, animaciones, carga) y ~2 veces por segundo en reposo; un visor oculto (los de los archivos vecinos que monta Nextcloud Viewer) no dibuja nunca.
- Carga: la comprobación de origen lejano muestrea menos puntos y la matriz de coordinación se consulta una sola vez por modelo.

## 0.15.1

- Tutorial: al terminar se devuelve explícitamente el control al visor (foco y controles activos) y el cuadro ya no se declara modal.

## 0.15.0

- Menú Archivo: tras guardar, el botón de guardar se sustituye por un resultado «✔ Guardado» con el nombre y el botón verde «Abrir el IFC unificado» (más «Guardar de nuevo»).
- Tutorial guiado la primera vez que se abre el visor (14 pasos, «Siguiente» / «Cancelar tutorial», Esc cancela); botón «?» para repetirlo.
- Los CSV (colisiones, elementos visibles, propiedades) se guardan ahora junto al IFC en Nextcloud, sin sobrescribir (añade « (2)» si ya existe), con aviso en pantalla; si no es posible (página pública), se descargan.

## 0.14.0

- Menú «Archivo» en el visor (federaciones): «Guardar federación como un solo IFC». Crea `Nombre (unificado).ifc` junto al `.ifcfed`, sin sobrescribir nunca un archivo existente.
- La unión la hace IfcOpenShell (`bin/unify_ifc.py`, venv en `/opt/ifcviewer-venv`) con baja prioridad (`nice`), límite de 15 min y un solo proceso a la vez. Conserva todos los GlobalId; deja un único IfcSite, un IfcBuilding por nombre y una planta por nombre y edificio.
- Avisos tras unir: plantas que no existen en todos los archivos, plantas con cotas distintas (>1 cm) y plantas con nombres distintos a la misma cota.
- Nuevo endpoint `POST /apps/ifcviewer/unify`. Ajuste opcional: `occ config:app:set ifcviewer python --value=/ruta/python`.

## 0.13.1

- Aviso de origen lejano: texto empieza por "Este modelo…" y muestra el nombre del archivo solo si se conoce. Al cancelar la carga se cierra el visor y se vuelve a Archivos.
- Menos temblor en modelos lejos del origen: la geometría se carga recentrada y el desplazamiento se aplica en la matriz de cada pieza en doble precisión (las coordenadas del mundo no cambian).

## 0.13.0

- Aviso antes de visualizar un IFC situado muy lejos del origen de coordenadas (más de 100 km, típico de modelos georreferenciados en UTM): ventana con las coordenadas aproximadas y el sistema de referencia del IFC (si lo trae), con "Abrir de todos modos" o "Cancelar". Se comprueba antes de generar la geometría.
- En federaciones, además se avisa si un archivo usa un origen distinto al anterior (cerca/lejos o a más de 1 km), porque no se superpondrán.

## 0.12.1

- Se retira la descarga adelantada de 0.12.0: los IFC de una federación vuelven a cargarse uno a uno, cada uno con su porcentaje de descarga y apareciendo en cuanto está listo. Se mantiene el arreglo del modelo por instancia.

## 0.12.0

- Federaciones más rápidas: los IFC se descargan por adelantado (hasta tres por delante) mientras se procesa el anterior, en vez de uno detrás de otro. En una prueba con cuatro IFC del tamaño de los reales (11,5, 6, 6 y 4,4 MB) la apertura bajó de ~21 s a ~4 s en un servidor de pruebas lento; la mejora depende de cuánto tarde la descarga en tu servidor. El procesado de la geometría no cambia, así que no se pierde información.
- Arreglo: el modelo abierto ya no se guarda en una variable global compartida. Nextcloud Viewer puede montar a la vez los visores de archivos vecinos y el último en terminar sustituía el modelo de la federación (fallos en colisiones, propiedades o comentarios según el orden de carga).
- Mediciones de tiempo de carga con `console.debug` ("ifcviewer tiempos").

## 0.11.5

- Arreglo: los dos elementos de una colisión quedaban atenuados junto con el resto del modelo (por eso se veían translúcidos y, con el contorno, "rayados"). Ahora se muestran sólidos, naranja y turquesa, sin atenuar.

## 0.11.4

- Colisiones: se elimina el contorno de silueta. Separaba las caras de los elementos (aspecto rayado o "explosionado") porque el modelo trae los vértices duplicados por cara. Los dos elementos se resaltan ahora como sólidos, igual que en la selección normal, uno naranja y otro turquesa.

## 0.11.3

- Se retira el contorno más grueso de la 0.11.2 (parecía una separación de la geometría): la selección vuelve a no tener contorno y el de las colisiones vuelve a su grosor anterior.
- Botón "Ocultar marcas y resaltado" en los paneles de Colisiones y Comentarios: quita las chinchetas y el resaltado para ver el modelo limpio, sin perder la lista; "Mostrar marcas" las recupera, y se muestran solas al elegir una colisión o comentario o al detectar de nuevo.

## 0.11.2

- Contorno más grueso en los elementos de una colisión y también en el elemento seleccionado (blanco en tema oscuro, negro en claro).
- "Comentar" una colisión abre el borrador al instante; si la colisión ya estaba seleccionada, la miniatura también es inmediata.
- Los CSV descargados llevan el nombre del archivo abierto (por ejemplo `Electricidad Baja Tensión (federado) - colisiones.csv`), también en las federaciones.

## 0.11.1

- Colisiones: una colisión ya comentada se marca como "Comentada" (o "Resuelta" si su comentario está resuelto) y su botón pasa a "Ver comentario". El vínculo es por la pareja de GlobalId, así que sobrevive entre sesiones.
- Al comparar solo dos archivos, el resto de archivos se oculta (se pueden volver a mostrar en Visibilidad) y se muestra la primera colisión; el resto del modelo queda atenuado.
- Resaltado de colisión mejorado: cada elemento con su color (naranja y turquesa, con el mismo punto de color en el listado) y un contorno que lo rodea.
- Arreglo: "Mostrar todo" también restablece el filtro por archivo.

## 0.11.0

- Detección de colisiones en federaciones: botón nuevo en la columna de herramientas (solo con varios IFC). Compara archivos distintos (todos entre sí, o un archivo contra otro) con una tolerancia en mm; descarta primero por cajas envolventes y comprueba después la intersección real de triángulos (three-mesh-bvh). Se ignoran los elementos ocultos y IfcSpace/IfcOpeningElement/IfcAnnotation.
- Listado de colisiones numerado (elementos, archivos, tipos IFC y solape) con chinchetas rojas; al pulsar una se resaltan los dos elementos y la cámara vuela al punto.
- "Descargar CSV": una fila por colisión con archivo, GlobalId, nombre, tipo y ExpressID de ambos elementos, solape (mm) y coordenadas del punto, para localizarlas y corregirlas en el software de modelado.
- "Comentar": convierte una colisión en un comentario del visor (con miniatura y cámara).
- Las chinchetas de comentarios y de colisiones conviven.

## 0.10.1

- Carga más ligera: las geometrías repetidas comparten una sola malla y se libera cada geometría de WASM al copiarla (menos memoria y tiempo; evita "out of memory" al federar varios IFC grandes). Si aun así falta memoria, el aviso indica el archivo.

## 0.10.0

- Federación de IFC: varios archivos IFC se abren juntos desde un archivo `.ifcfed` (JSON con la lista de IFC de la misma carpeta). El árbol muestra un nodo por archivo; Visibilidad gana la pestaña "Archivos" (ocultar/aislar por disciplina) y las plantas de distintos archivos con el mismo nombre se agrupan.
- Botón "Federar archivos IFC" en la columna de herramientas: lista los IFC de la carpeta, se eligen dos o más y se crea el `.ifcfed`.
- Propiedades y exportación CSV indican el archivo de cada elemento.
- Internamente, los elementos se identifican con un identificador global (modelo + expressID) para que no choquen entre archivos.
- Requiere añadir `"ifcfed": ["application/x-ifcfed"]` a `config/mimetypemapping.json` del servidor.

## 0.9.2

- Comentarios: el archivo es ahora oculto (`.nombre.ifc.comentarios.json`). Un archivo visible de la 0.9.0 se migra solo al siguiente guardado.

## 0.9.1

- Comentarios: el segundo guardado ya no falla en el servidor (se fusiona con lo que haya en el archivo antes de escribir, sin usar `If-Match`); los borrados se conservan como lápidas para no resucitar al fusionar. El error muestra el código HTTP.

## 0.9.0

- Comentarios con captura de cámara: botón nuevo en la columna de herramientas. Se hace clic en el modelo, se escribe el texto y se guarda con la vista de cámara, la miniatura y el elemento.
- Chinchetas numeradas en el modelo; al abrir un comentario la cámara vuela a su vista. Se pueden resolver, reabrir y borrar.
- Se guardan en `nombre.ifc.comentarios.json` junto al IFC (WebDAV, con control de cambios simultáneos). En el enlace público de los QR no se muestran por ahora.

## 0.8.2

- Estructura: los nombres largos se parten en varias líneas, de modo que el resalte del elemento seleccionado abarca siempre todo el texto.

## [0.8.1] - 2026-12-18

### Changed

- Los elementos de cada planta se listan en orden alfabético natural (CI0-R.2 antes que CI0-R.10); la estructura (edificio, plantas) conserva el orden del modelo.
- La exportación se simplifica a CSV (se retira la hoja de datos .xlsx).

## [0.8.0] - 2026-12-18

### Added

- Exportar a CSV o "hoja de datos" (.xlsx) las propiedades del elemento seleccionado (conjunto, propiedad, valor).
- "Exportar lo visible" en Visibilidad: una fila por elemento visible (ExpressID, GlobalId, nombre, tipo IFC, disciplina, planta, sistema y las propiedades de Identificación y Características; las numéricas como números, con la unidad en la cabecera). Con barra de progreso y Esc para cancelar.
- El CSV usa UTF-8 con BOM y ";" como separador cuando el idioma usa coma decimal.

## [0.7.0] - 2026-12-18

### Added

- Herramienta de medición: distancia entre dos puntos (con ajuste automático al vértice cercano), con desglose horizontal y vertical; deshacer y borrar todas.
- Plano de corte horizontal o vertical (ejes X e Y de IFC) con deslizador de posición e inversión de lado; lo recortado tampoco se puede seleccionar ni medir.

## [0.6.0] - 2026-12-18

### Added

- Panel "Visibilidad": filtros por plantas, tipos de elemento y sistemas (IfcSystem), con "solo", "Todos" y "Ninguno".
- Ocultar, aislar y mostrar todo sobre la selección (un elemento o todo lo que cuelga de una planta); modo "atenuar en lugar de ocultar".
- Búsqueda en el árbol de Estructura (sin distinguir mayúsculas ni acentos).

## [0.5.2] - 2026-12-18

### Fixed

- Se leen también las propiedades definidas en el tipo del elemento (IfcRelDefinesByType).
- La rueda de carga de Nextcloud Viewer ya no se queda al abrir un segundo IFC.

## [0.5.1] - 2026-12-18

### Added

- Brújula del norte que gira con la cámara; usa `TrueNorth` del IFC (por defecto +Y).

## [0.5.0] - 2026-12-18

### Added

- Desplegable "Vistas": planta, frente, posterior, izquierda, derecha, cuatro isométricas por cuadrante y encuadrar, con transición suave.
- Al seleccionar un elemento en Estructura, la cámara se acerca a él con una transición suave y el resto del modelo se atenúa. Un clic en el vacío quita la selección.

### Changed

- Títulos del panel de Propiedades legibles en tema claro; flechas de los desplegables internos iguales a las del árbol.

## [0.4.0] - 2026-12-17

### Added

- Propiedades por disciplina (electricidad, fontanería, saneamiento, climatización, iluminación, incendios, edificio), configurables en `src/config/properties.json` (ver `docs/properties-config.md`).
- Se oculta el botón de reproducción del visor de Nextcloud mientras hay un IFC abierto.

## [0.3.1] - 2026-12-16

### Changed

- Desplegables más compactos, árbol plegado al abrir y flechas dibujadas con CSS.

## [0.3.0] - 2026-12-16

### Added

- Desplegables Estructura y Propiedades plegados, con aviso si no hay selección.
- Paleta basada en el color principal de Nextcloud y botón de tema claro/oscuro.
- Idiomas inglés, español y gallego según el idioma de Nextcloud.

## [0.2.1] - 2026-08-23

### Fixed

- IFC entity resolution across multiple loaded IFC models.
- Selection workflow now resolves entities using the originating IFC model context.
- Correct association between Three.js meshes and IFC model instances.

### Improved

- Added modelID propagation from IFC models to generated Three.js meshes.
- ViewerController now retains references to loaded IFC models.
- ViewerApp maintains a collection of loaded IFC models for entity lookup.
- Removed temporary debugging and diagnostic logs used during selection investigation.

### Technical Notes

- The root cause was not raycasting or ExpressID identification.
- Element selection was already returning the correct ExpressID.
- Entity lookup was being performed against an incorrect IFC model instance when multiple models were loaded during the same viewer session.
- The solution associates each generated mesh with its originating modelID and resolves entities using the corresponding IFC model.

## [0.2.0] - 2026-08-22

### Added

- IFC element selection using raycasting.
- Temporary highlight of selected IFC elements.
- IFC metadata propagation from WebIFC to Three.js meshes.
- ExpressID-based element identification.

### Improved

- Selection workflow optimization.
- Highlight material reuse.
- Selection state management.

## [0.2.0] - 2026-08-21

### Added

- Native integration with Nextcloud Viewer.
- IFC file loading pipeline.
- WebIFC initialization and model parsing.
- IFC geometry extraction.
- Three.js rendering engine integration.
- BufferGeometry generation from IFC geometry data.
- Geometry placement using IFC transformation matrices.
- Automatic camera fitting to loaded models.
- OrbitControls support.
- Zoom, pan and orbit navigation.
- Scene diagnostics and debugging logs.

### Fixed

- IFC geometry positioning issues.
- Camera framing and visibility issues.
- Scene bounding box calculation.
- Geometry transformation handling.

## [0.1.0]

### Added

- Initial repository infrastructure.
- Project documentation structure.
- Build system configuration.
- Nextcloud application skeleton.
