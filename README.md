# IFC Viewer

Native IFC Viewer for Nextcloud.

IFC Viewer is an open-source Nextcloud application that enables native visualization of Industry Foundation Classes (IFC) models directly within the Files application.

The project aims to provide a modern, high-performance BIM viewer tightly integrated with the Nextcloud ecosystem while remaining fully open source and easy to extend.

---

## Project objectives

The main goals of the project are:

- Native integration with Nextcloud.
- High-performance visualization of IFC models.
- Selection and inspection of BIM elements.
- Scalable architecture for future features.
- Maintainable and well-documented codebase.
- Fully open-source development.

---

## Project status

**Current status:** Functional IFC Geometry Viewer

The application can currently:

- Open IFC files from Nextcloud Files.
- Load IFC geometry using WebIFC.
- Generate Three.js geometries from IFC data.
- Render IFC models inside the Nextcloud Viewer.
- Automatically fit the camera to loaded models.
- Navigate the model using orbit, pan and zoom controls.

The viewer is now capable of displaying real IFC models end-to-end.

Current development focuses on improving rendering quality, model interaction and BIM-specific functionality.

---

## Planned features

Implemented:

- IFC model visualization.
- Orbit, pan and zoom navigation.
- Automatic camera fitting.

Planned:

- BIM element selection.
- Property inspection.
- Visibility control.
- Section planes.
- Measurement tools.
- Performance optimization for large models.
- Support for multiple IFC entities and materials.

---

## Technology stack

- Nextcloud App Framework
- Vue.js
- Three.js
- WebIFC
- Webpack
- JavaScript (ES6)

The project follows an open-source and modular architecture designed for future BIM extensions.

---

## Repository structure

```
docs/
├── ai/
├── architecture/
├── decisions/
└── implementation/

CHANGELOG.md
LICENSE
README.md
VERSION
```

Project documentation will grow alongside the implementation.

---

## Documentation

Technical documentation is organized inside the `docs/` directory.

- `docs/architecture/` – Project architecture and repository organization.
- `docs/decisions/` – Architecture Decision Records (ADRs).
- `docs/implementation/` – Implementation notes and development progress.
- `docs/ai/` – AI collaboration documents.

Each directory has a single responsibility and serves as the official reference for its respective area.

---

## Roadmap

Completed milestones:

- **v0.1.0 — Repository Foundation**
- **v0.2.0 — Core Architecture**
- **v0.3.0 — Application Skeleton**
- **v0.4.0 — First IFC Rendering**

Current milestone:

- **v0.5.0 — BIM Interaction**

---

## Contributing

Contributions are welcome.

Before submitting code, contributors are encouraged to review the project documentation and follow the established development workflow.

---

## License

This project is licensed under the MIT License.

See the `LICENSE` file for details.
