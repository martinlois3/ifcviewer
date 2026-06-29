# Architecture Overview

## Purpose

This document provides a high-level overview of the IFC Viewer architecture and serves as the entry point to the project's technical documentation.

Detailed architectural information is documented in the corresponding architecture and ADR documents.

---

## Documentation structure

| Document | Purpose |
|----------|---------|
| application.md | Overall application architecture. |
| repository.md | Repository organization and documentation structure. |
| ADR-0001 | Core architectural principles. |

---

## Architecture at a glance

The IFC Viewer is a native Nextcloud application composed of independent modules responsible for viewer integration, IFC processing, rendering and user interaction.

The architecture emphasizes:

- Native Nextcloud integration.
- Modular design.
- Independent components.
- Long-term maintainability.
- Performance with large BIM models.

---

## Documentation philosophy

Architecture documentation follows these principles:

- One responsibility per document.
- ADRs record architectural decisions.
- Documentation evolves together with the implementation.
- Historical reports remain the project's archival reference.
- Repository documentation is the project's current technical reference.