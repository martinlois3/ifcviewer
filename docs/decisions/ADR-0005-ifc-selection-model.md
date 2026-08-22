# ADR-0005 — IFC Selection Model

- Status: Accepted
- Date: 2026-08-22

---

## Context

The IFC Viewer project is evolving from a geometry renderer into a BIM interaction tool.

Future functionality such as property inspection, visibility management, hierarchy exploration and BIM navigation requires a mechanism to identify IFC entities after they have been converted into Three.js meshes.

The rendering pipeline generates one or more Three.js meshes from IFC geometry extracted through Web-IFC.

A reliable link between rendered geometry and the original IFC entity is therefore required.

---

## Decision

Each generated Three.js mesh shall store IFC identification data inside the native Three.js `userData` object.

The following metadata shall be propagated from Web-IFC:

```js
mesh.userData = {
        expressID,
        geometryExpressID,
}
```

Element selection shall be implemented using `THREE.Raycaster`.

The selected IFC entity shall be identified through its `expressID`.

A temporary visual highlight shall be applied to the selected mesh using a reusable highlight material.

The viewer shall maintain the current selection state to avoid unnecessary updates when the user repeatedly selects the same element.

---

## Consequences

Benefits:

- Simple integration with Three.js.
- Direct association between rendered geometry and IFC entities.
- Foundation for future BIM interaction features.
- Low implementation complexity.
- Efficient selection workflow.
- Reusable highlighting mechanism.

Trade-offs:

- IFC entities composed of multiple meshes may require grouping mechanisms in future iterations.
- Additional indexing structures may be necessary for large-model optimization.

---

## Related documents

- `docs/architecture/rendering.md`
- `docs/implementation/status.md`
- `ADR-0004-geometry-extraction.md`
