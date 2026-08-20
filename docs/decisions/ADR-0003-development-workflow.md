# ADR-0003 — Development Workflow

- Status: Accepted
- Date: 2026-06-30

---

## Context

The IFC Viewer project is developed using multiple environments:

- Linux server hosting the Nextcloud instance.
- Local Windows development workspace.
- Visual Studio Code.
- GitHub Desktop.
- GitHub repository.

During the early implementation phase, several deployment strategies were evaluated.

Synchronizing the complete project, including generated artifacts and Node.js dependencies, introduced inconsistencies between Windows and Linux environments, particularly regarding executable permissions and dependency management.

A consistent workflow was required to maximize development speed while ensuring reproducible builds and a clean Git history.

---

## Decision

During active development, the Linux server shall be the primary development environment.

Source code shall be modified directly on the server.

Application builds shall be performed on the Linux server using the project's build system.

Node.js dependencies shall always be installed on the target Linux environment and shall never be copied from Windows.

Once a development milestone has been validated:

- The project shall be synchronized to the local Windows workspace.
- Changes shall be committed using Git.
- Stable revisions shall be published to the remote repository.

Generated artifacts and platform-specific dependencies shall not be versioned unless explicitly required.

---

## Consequences

Benefits:

- Faster development cycle.
- Consistent Linux builds.
- Elimination of cross-platform permission issues.
- Cleaner repository history.
- Reduced deployment errors.

Trade-offs:

- The server becomes the primary development environment.
- Synchronization with the local repository becomes an additional development step.

---

## Related documents

- `docs/development/workflow.md`
- `README.md`