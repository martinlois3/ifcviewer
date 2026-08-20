# ADR-0004 — Geometry Extraction

- Status: Accepted
- Date: 2026-06-30

---

## Context

The IFC Viewer application requires an efficient mechanism to extract renderable geometry from IFC models using the Web-IFC library.

Several approaches were evaluated during the initial implementation phase.

A direct traversal of IFC entities was considered by iterating over all ExpressIDs obtained from the model and attempting to retrieve geometry individually.

However, IFC entities represent a wide variety of concepts, including geometry, metadata, properties, relationships, units and project structure. Most entities do not contain renderable geometry.

An architecture based on manual entity traversal would introduce unnecessary complexity, reduce performance and duplicate functionality already provided by Web-IFC.

---

## Decision

Geometry extraction shall rely exclusively on the geometry streaming facilities provided by Web-IFC.

The application shall obtain renderable elements through the following pipeline:

```text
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

The application shall not attempt to discover renderable entities by traversing all IFC objects manually.

Geometry extraction shall be delegated entirely to the Web-IFC geometry pipeline.

The resulting vertex and index buffers shall become the input for the rendering subsystem.

---

## Consequences

Benefits:

- Alignment with the intended Web-IFC architecture.
- Improved performance.
- Elimination of unnecessary entity traversal.
- Simpler implementation.
- Better scalability for large IFC models.
- Direct compatibility with future rendering optimizations.

Trade-offs:

- Stronger dependency on the Web-IFC geometry pipeline.
- Geometry extraction follows the abstractions defined by Web-IFC rather than the raw IFC schema.

---

## Related documents

- `docs/implementation/rendering.md`
- `docs/architecture/application.md`