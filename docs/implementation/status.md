# Project Status

**Project:** IFC Viewer for Nextcloud

**Status:** Active Development

**Last updated:** 2026-06-30

---

# Overview

The project is currently focused on implementing the core rendering pipeline of the IFC viewer.

The architectural foundation has been established and documented through the Architecture Decision Records (ADR). The repository structure, development workflow and geometry extraction strategy are considered stable.

The current objective is to complete the first end-to-end rendering of IFC geometry using Web-IFC and Three.js.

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

A dedicated GeometryBuilder component has been proposed and will become responsible for converting Web-IFC geometry into Three.js objects.

---

# Development Workflow

Current workflow:

1. Modify source code directly on the Linux development server.
2. Build using:

```bash
npm run build:dev
```

3. Validate changes immediately in Nextcloud.
4. Synchronize the validated code to the local Windows workspace.
5. Commit changes using GitHub Desktop.
6. Publish stable revisions to GitHub.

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

# Pending Implementation

High priority:

- GeometryBuilder service.
- THREE.BufferGeometry generation.
- THREE.Mesh creation.
- Transformation matrix application.
- Scene insertion.

Medium priority:

- Materials.
- Camera controls.
- Object selection.
- Visibility management.
- Properties inspection.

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

Temporary debugging code remains inside IFCService and WebIfcService.

Once GeometryBuilder is implemented, the temporary inspection code should be removed.

---

# Known Issues

- Push notifications (WebSocket) are unavailable in the local Nextcloud server.
- This does not affect the IFC Viewer.

---

# Open Decisions

Proposed:

- Introduce GeometryBuilder as the dedicated conversion layer between Web-IFC and Three.js.

Not yet implemented.

---

# Next Milestone

**Milestone: First IFC Rendering**

Objectives:

- Implement GeometryBuilder.
- Convert Web-IFC buffers into THREE.BufferGeometry.
- Generate the first THREE.Mesh.
- Apply placement transformations.
- Render the first IFC element inside the viewer.

Completion of this milestone will validate the complete rendering pipeline and establish the graphical foundation of the application.

---

# Related Documentation

Architecture:

- ADR-0001 — Architecture Principles
- ADR-0002 — Application Architecture
- ADR-0003 — Development Workflow
- ADR-0004 — Geometry Extraction

Technical documentation:

- docs/architecture/
- docs/implementation/

Session history:

- Technical diaries