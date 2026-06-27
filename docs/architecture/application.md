# Application Architecture

## Purpose

This document defines the overall architecture of the IFC Viewer application.

Its objective is to establish the project's technical foundation before implementation begins.

All architectural decisions must remain consistent with this document.

---

## Design principles

- Native Nextcloud integration.
- Modular architecture.
- Low coupling between components.
- High cohesion.
- Open-source first.
- Performance-oriented design.
- Extensibility.
- Maintainability.
- Testability.
- Technology-agnostic architecture.

---

## High-level architecture

The application is organized into independent layers to maximize maintainability, extensibility and testability.

```text
Nextcloud Files
       │
       ▼
Viewer Integration Layer
       │
       ▼
Application Core
       │
 ┌─────┼───────────┐
 ▼     ▼           ▼
IFC   Rendering   UI
Engine   Engine   Components
       │
       ▼
Three.js + WebIFC
```

Each layer has a single responsibility and communicates only with adjacent layers whenever possible.

---

## Main components

The application is composed of the following logical components:

| Component | Responsibility |
|-----------|----------------|
| Viewer Integration | Integrates the application into the Nextcloud Files interface. |
| Application Core | Coordinates all application modules and lifecycle. |
| IFC Engine | Loads, parses and manages IFC models. |
| Rendering Engine | Manages the Three.js scene, camera and rendering loop. |
| Interaction Manager | Handles user interaction and object selection. |
| Property Manager | Retrieves and displays IFC properties. |
| UI Components | Implements toolbars, panels and dialogs. |
| Configuration Manager | Stores application settings and user preferences. |

Each component must expose a clear public interface while minimizing dependencies with other modules.

---

## Rendering pipeline

The rendering process follows these stages:

1. Nextcloud opens an IFC file.
2. The Viewer Integration initializes the application.
3. The IFC Engine loads and parses the IFC model.
4. The Rendering Engine builds the Three.js scene.
5. UI Components become available.
6. The user interacts with the model.
7. Selection events are propagated to the Property Manager.
8. IFC properties are displayed in the user interface.

This pipeline separates data loading, rendering and interaction to simplify future maintenance and feature development.
---

## Nextcloud integration

The application is designed as a native Nextcloud app.

The integration follows the official Viewer architecture and relies exclusively on public APIs whenever possible.

The viewer lifecycle is:

1. The user opens an IFC file from the Files application.
2. Nextcloud detects the associated MIME type.
3. The Viewer selects the registered handler.
4. The IFC Viewer application is initialized.
5. The frontend retrieves the file information provided by the Viewer.
6. The IFC model is processed and rendered.

The application does not modify Nextcloud core or existing viewer applications. Instead, it integrates through the standard extension mechanisms provided by the platform.

---

## External dependencies

The project minimizes external dependencies to reduce complexity and simplify long-term maintenance.

The core technologies are:

| Dependency | Purpose |
|------------|---------|
| Nextcloud App Framework | Native integration with Nextcloud. |
| Vue 2 | User interface integrated with the Nextcloud Viewer. |
| Three.js | 3D rendering engine. |
| WebIFC | IFC parsing and data access. |

That Open Components may be incorporated selectively when they provide a clear technical advantage without compromising the project's architecture.

No dependency should be introduced unless its long-term maintenance cost is justified.

---

## Architecture Decision Records

All major architectural decisions must be documented as ADRs under:

```

docs/decisions/

```

---

## Architecture goals

The architecture is designed to support the project's evolution without requiring major structural changes.

The main objectives are:

- Native integration with Nextcloud.
- Clear separation of responsibilities.
- Independent and reusable components.
- Progressive feature implementation.
- Long-term maintainability.
- Performance with large IFC models.
- Easy testing and debugging.
- Minimal dependency on third-party frameworks.

Future functionality should be added by extending existing modules rather than modifying the application's core architecture.

---

## Revision history

| Version | Description |
|----------|-------------|
| 0.1 | Initial architecture document |