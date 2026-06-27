## ADR-0001 — Architecture Principles

- Status: Accepted
- Date: 2026-06-27

---

## Context

The IFC Viewer project requires a stable architectural foundation before implementation begins.

Early architectural decisions should remain consistent throughout the project's lifetime to minimize technical debt and facilitate future evolution.

---

## Decision

The application will follow these principles:

- Native integration with Nextcloud.
- Modular architecture.
- Clear separation of responsibilities.
- Low coupling between components.
- High cohesion.
- Performance-oriented design.
- Open-source first.
- Long-term maintainability.
- Technology-agnostic architecture.

---

## Consequences

Benefits:

- Easier maintenance.
- Better scalability.
- Simpler testing.
- Easier onboarding for contributors.
- Reduced technical debt.

Trade-offs:

- Slightly higher initial design effort.
- More architectural discipline required during development.

---

## Related documents

- `docs/architecture/application.md`
- `docs/architecture/repository.md`