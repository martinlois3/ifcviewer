# Changelog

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
