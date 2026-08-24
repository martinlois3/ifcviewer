# Project Status

**Project:** IFC Viewer for Nextcloud

**Status:** Active Development

**Last updated:** 2026-08-23

---

# Overview

The first end-to-end IFC rendering pipeline has been successfully implemented and validated.

The project can load IFC files, extract geometry through WebIFC and render real IFC models inside the Nextcloud Viewer using Three.js.

The current objective is to evolve the viewer from a geometry renderer into a BIM interaction platform by introducing element selection, property inspection and visibility management features.

---

# Current Architecture

The application follows a modular, service-oriented architecture.

Current main components:

- ViewerController
- IFCService
- WebIfcService
- ThreeService
- IFCModel
- Vue presentation layer
- GeometryBuilder
- OrbitControls integration

GeometryBuilder is responsible for converting WebIFC geometry data into Three.js BufferGeometry objects and acts as the bridge between the IFC engine and the rendering engine.

---

# Development Workflow

Current workflow:

1. Modify source code directly on the Linux development server.
2. Build using:

```bash
npm run build:dev
```

3. Validate changes immediately in Nextcloud.
4. Commit validated changes using Git.
5. Push stable revisiones to GitHub.
6. Track development progress through Github Issues, Milestones and Projects.

The `node_modules` directory is never synchronized between operating systems.

Dependencies are always installed directly on Linux using:

```bash
npm install
```

---

# Implemented Features

## Project foundation

- Repository structure established.
- Modular architecture implemented.
- Initial services created.
- Vue application integrated with Nextcloud.

---

## Three.js

Implemented:

- Scene creation.
- Perspective camera.
- Renderer.
- Render loop.
- Mesh management.
- Resource disposal.

Status:

Stable.

---

## Web-IFC

Implemented:

- WASM initialization.
- Singleton service.
- IFC model loading.
- Geometry API encapsulation.

Status:

Stable.

---

## IFC loading

Implemented:

- Model loading from URL.
- OpenModel().
- IFCModel abstraction.
- Entity inspection.
- FlatMesh streaming.
- PlacedGeometry extraction.
- Geometry retrieval.
- Vertex buffer retrieval.
- Index buffer retrieval.

Status:

Pipeline validated.

---

## IFC Rendering

Implemented:

- GeometryBuilder service.
- THREE.BufferGeometry generation.
- THREE.Mesh generation.
- IFC transformation matrix application.
- Scene insertion.
- Automatic camera fitting.
- OrbitControls integration.

Status:

Validated with real IFC models.

## BIM Interaction

Implemented:

- Raycasting-based element picking.
- IFC metadata propagation.
- ExpressID identification.
- Temporary element highlighting.
- Model-aware IFC entity resolution.
- Multi-model IFC selection support.

Status:

Validated with real IFC models.

---

# Validated Geometry Pipeline

```
OpenModel
        │
        ▼
StreamAllMeshes
        │
        ▼
FlatMesh
        │
        ▼
IfcPlacedGeometry
        │
        ▼
geometryExpressID
        │
        ▼
GetGeometry
        │
        ▼
GetVertexArray
GetIndexArray
```

The complete extraction pipeline has been successfully validated.

---

# Selection Pipeline Validation

A complete investigation of the BIM element selection workflow has been performed.

Validated components:

- Three.js raycasting.
- Mesh identification.
- ExpressID propagation.
- IFC entity retrieval.

Key finding:

The selection workflow was already obtaining the correct ExpressID from the selected geometry.

The root cause of the issue was entity resolution against an incorrect IFC model instance when multiple IFC models were loaded during the same viewer session.

Resolution:

- modelID propagation to generated Three.js meshes.
- IFC model tracking inside the viewer.
- Entity lookup using both modelID and expressID.

Result:

Reliable BIM element selection and IFC entity retrieval have been successfully validated.

---

# Pending Implementation

High priority:

- IFC property inspection.
- Visibility management.
- Material extraction from IFC styles.

Low priority:

- Performance optimizations.
- Geometry caching.
- Progressive loading.
- BCF integration.
- Measurements.
- Section planes.

---

# Current Technical Debt

None considered critical.

Temporary investigation and diagnostic logging used during geometry and selection validation has been removed.

No critical technical debt has been identified in the current selection pipeline.

---

# Known Issues

- Push notifications (WebSocket) are unavailable in the local Nextcloud server.
- This does not affect the IFC Viewer.

---

# Open Decisions

None currently considered critical.

The model-aware selection strategy has been validated and accepted.

Future architectural decisions will focus on:

- BIM element interaction.
- Property management strategy.
- Large model optimization.
- Material handling.

---

# Next Milestone

**Milestone: BIM Interaction**

Objectives:

- Element selection.
- Object highlighting.
- IFC property inspection.
- Visibility management.
- IFC hierarchy exploration.

Completion of this milestone will transform the viewer from a geometry renderer into a BIM model exploration tool.

---

# Related Documentation

Architecture:

- ADR-0001 — Architecture Principles
- ADR-0002 — Application Architecture
- ADR-0003 — Development Workflow
- ADR-0004 — Geometry Extraction
- ADR-0005 — IFC selection model
- ADR-0006 — IFC Entity Resolution by Model Context

Technical documentation:

- docs/architecture/
- docs/implementation/

Session history:

- Technical diaries
