# Repository

## Purpose

This document describes the repository organization, development workflow and documentation structure used in the IFC Viewer project.

---

## Repository structure

```text
docs/
├── ai/
├── architecture/
├── decisions/
└── implementation/

.gitignore
.editorconfig
CHANGELOG.md
LICENSE
README.md
VERSION
```

---

## Documentation

The documentation is organized into four categories:

* **ai/**: Instructions and context used by AI assistants.
* **architecture/**: Official project architecture documentation.
* **decisions/**: Architecture Decision Records (ADRs) and technical decisions.
* **implementation/**: Development progress, implementation notes and technical details.

---

## Development workflow

Every development task follows the same workflow:

1. Create or select a GitHub Issue.
2. Implement the required changes in Visual Studio Code.
3. Commit the changes using GitHub Desktop.
4. Push the changes to GitHub.
5. Verify the result.
6. Close the Issue.
7. Move the Issue to **Done**.

---

## Version control

* One logical change per commit.
* Clear and concise commit messages.
* Push after every completed task.
* The `main` branch always remains in a working state.

---

## Project management

GitHub is used as the project's management platform.

* **Issues** represent individual tasks.
* **Projects** track development progress.
* **Milestones** group related work.
* **Labels** classify issues by purpose.

Engineering notes, research and AI conversations are maintained separately from the repository documentation.
