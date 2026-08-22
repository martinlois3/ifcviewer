# Nextcloud Integration

## Purpose

This document defines how the IFC Viewer integrates with the Nextcloud platform.

It describes the interaction between the application and the Nextcloud Viewer, the file opening lifecycle and the responsibilities of each layer.

---

## Objectives

- Native integration with Nextcloud.
- Reuse the official Viewer infrastructure.
- Avoid modifications to Nextcloud core.
- Keep the integration compatible with future Nextcloud releases.

---

## Integration architecture

The IFC Viewer integrates with Nextcloud using the official Viewer infrastructure.

The integration follows this lifecycle:

```text
User opens an IFC file
        │
        ▼
Nextcloud Files
        │
        ▼
Viewer
        │
        ▼
Registered IFC Handler
        │
        ▼
ViewerApp (Vue)
        │
        ▼
Application Core
        │
   ┌────┴────┐
   ▼         ▼
IFC Engine  Rendering Engine
```

Each layer has a clearly defined responsibility and communicates only through the official integration points provided by Nextcloud.

---

## Responsibilities

### Nextcloud Files

Responsible for:

- File storage.
- Access permissions.
- File metadata.
- Launching the Viewer.

### Nextcloud Viewer

Responsible for:

- Selecting the appropriate handler.
- Initializing the viewer.
- Providing the frontend with the required file information.

### IFC Viewer

Responsible for:

- Coordinating the application lifecycle.
- Managing the IFC processing pipeline.
- Coordinating rendering and user interaction.

### IFC Engine

Responsible for:

- Reading IFC files.
- Extracting geometry.
- Accessing IFC properties.
- Managing IFC entities.

### Rendering Engine

Responsible for:

- Creating and updating the Three.js scene.
- Camera management.
- Rendering loop.
- Object selection.

### UI Components

Responsible for:

- Toolbar.
- Property panel.
- Dialogs.
- User interaction.

---

## File opening lifecycle

The complete lifecycle of an IFC file is:

1. The user selects an IFC file in Nextcloud Files.
2. Nextcloud identifies the associated MIME type.
3. The Viewer selects the registered IFC handler.
4. The frontend application is initialized.
5. The file metadata is received.
6. The IFC file is downloaded through the authenticated URL.
7. The IFC Engine parses the model.
8. The Rendering Engine creates the 3D scene.
9. The user interacts with the model.
10. Properties and geometry are synchronized through the Application Core.

---

## Design rules

The following rules must always be respected:

- Do not modify Nextcloud core.
- Use public APIs whenever available.
- Keep backend responsibilities to a minimum.
- Isolate IFC processing from rendering.
- Keep UI independent from business logic.
- Each component must have a single responsibility.
- Dependencies must be unidirectional.

---

## Current implementation

The viewer is currently integrated through the official Nextcloud Viewer API.

IFC files can be opened directly from the Files application and rendered inside the native Nextcloud Viewer.

The frontend entry point is ViewerApp, which coordinates IFC loading and rendering through the service layer.

The current implementation has been validated using real IFC models and supports:

- IFC loading.
- Geometry extraction through WebIFC.
- Three.js rendering.
- Automatic camera fitting.
- Orbit, pan and zoom navigation.

---

## Related documents

- `application.md`
- `overview.md`
- `repository.md`
- `../decisions/ADR-0001-architecture-principles.md`