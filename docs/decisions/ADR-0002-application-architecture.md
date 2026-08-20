# ADR-0002 — Application Architecture and Layered Design

- Status: Accepted
- Date: 2026-06-27

---

## Context

The IFC Viewer project integrates several independent technologies, including Nextcloud, Vue.js, Three.js and Web-IFC.

Without a clear architectural structure, responsibilities would quickly become mixed, making the application difficult to maintain, test and evolve.

The project is expected to grow incrementally over time, adding new capabilities such as geometry generation, property inspection, selection, visibility control, measurements, BCF support and performance optimizations.

---

## Decision

The application will adopt a layered, service-oriented architecture based on clear separation of responsibilities.

Each component shall have a single, well-defined responsibility.

The main architectural layers are:

- Presentation layer (Vue components).
- Application controller.
- Domain services.
- Domain models.
- Infrastructure services.
- External libraries.

The application controller coordinates the workflow without containing business logic.

Domain services encapsulate application behaviour.

Domain models represent IFC entities and application state.

Infrastructure services encapsulate access to external libraries and platform-specific APIs.

Dependencies shall flow only from higher-level layers towards lower-level layers.

Direct coupling between independent services shall be avoided.

---

## Consequences

Benefits:

- High cohesion.
- Low coupling.
- Easier testing.
- Better maintainability.
- Simpler replacement of external libraries.
- Improved scalability as new features are introduced.

Trade-offs:

- Greater number of classes and files.
- Higher initial design effort.
- More coordination required between services.

---

## Related documents

- `docs/architecture/application.md`
- `docs/architecture/repository.md`