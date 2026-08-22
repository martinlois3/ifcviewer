# Rendering Pipeline

## Purpose

This document defines the rendering architecture of the IFC Viewer.

It describes how IFC geometry is transformed into an interactive 3D scene.

---

## Objectives

- High rendering performance.
- Large model support.
- Clear separation between rendering and IFC processing.
- Extensible rendering architecture.

---

## Rendering pipeline

```text
IFC File
    │
    ▼
WebIFC
    │
    ▼
StreamAllMeshes
    │
    ▼
IfcPlacedGeometry
    │
    ▼
GeometryBuilder
    │
    ▼
THREE.BufferGeometry
    │
    ▼
THREE.Mesh
    │
    ▼
ThreeService Scene
    │
    ▼
Automatic Camera Fit
    │
    ▼
OrbitControls
    │
    ▼
Renderer
    │
    ▼
Screen
```

---

## Rendering stages

1. Load IFC file.
2. Open IFC model using WebIFC.
3. Stream renderable meshes through StreamAllMeshes().
4. Extract IfcPlacedGeometry objects.
5. Retrieve vertex and index buffers.
6. Convert geometry using GeometryBuilder.
7. Create THREE.BufferGeometry instances.
8. Create THREE.Mesh objects.
9. Apply IFC placement transformations.
10. Insert meshes into the Three.js scene.
11. Automatically fit the camera to the model.
12. Enable OrbitControls.
13. Start render loop.

---

## Scene components

The rendering engine is composed of:

- Scene
- Camera
- Renderer
- Lights
- Grid
- Axes
- IFC meshes
- Selection overlay
- Clipping planes (future)
- Post-processing (future)

---

## Design principles

- Rendering must be independent from IFC parsing.
- Rendering must be stateless whenever possible.
- GPU resources must be managed efficiently.
- Scene updates should be incremental.
- Large models must remain interactive.

---

## Related documents

- `application.md`
- `nextcloud-integration.md`
- `ADR-0001-architecture-principles.md`