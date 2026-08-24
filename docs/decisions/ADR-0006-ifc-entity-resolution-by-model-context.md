# ADR-0005 - IFC Entity Resolution by Model Context

## Status

Accepted

---

## Context

The viewer supports IFC model loading through WebIFC and rendering through Three.js.

During implementation of BIM element selection, raycasting correctly identified the selected geometry and its associated ExpressID.

However, IFC entity lookup could return incorrect results when multiple IFC models were loaded during the same viewer session.

The issue was caused by resolving entities against an incorrect IFC model instance.

---

## Decision

Every generated Three.js mesh shall store the originating IFC model identifier (modelID) in mesh.userData.

The viewer shall maintain references to loaded IFC models.

IFC entity lookup shall be performed using:

- modelID
- expressID

The selected IFC entity shall always be resolved from the IFC model that generated the selected geometry.

---

## Consequences

### Positive

- Reliable IFC entity retrieval.
- Correct behaviour with multiple loaded IFC models.
- Deterministic BIM selection workflow.
- Foundation for IFC property inspection.
- Foundation for future BIM interaction features.

### Negative

- Additional metadata stored per generated mesh.
- Viewer lifecycle must maintain references to loaded IFC models.

---

## Validation

The following components were validated during investigation:

- Three.js raycasting.
- Mesh identification.
- ExpressID propagation.
- IFC entity retrieval.

The investigation confirmed that ExpressID propagation was already correct and that the root cause was model context resolution.

---

## Implementation

Implemented in:

- ViewerController
- ViewerApp
- IFCService
- ThreeService

Git commit:

- e3738c0 - Fix IFC entity selection across multiple loaded models
