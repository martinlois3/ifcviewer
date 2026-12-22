# IFC Viewer

A Nextcloud app to view and coordinate IFC building models directly from Files. Models are processed in the browser.

## Features

- Spatial tree with search, properties grouped by discipline, visibility filters by storey, type and system
- Section planes, distance measurement, preset views and north compass
- Federation of several IFC files (`.ifcfed`) and clash detection between them
- Issues with camera snapshots, status, priority, type, assignee, due date, labels and replies
- Send issues to Nextcloud Deck as a task list
- CSV export of element properties and clashes
- Public viewer page for IFC files shared by link without password
- Optional comments from link visitors, enabled per model in the comments panel, with a Nextcloud notification for each new one. Note: comments are stored in a hidden file next to the model, so a **shared folder** link also gives access to internal comments; share single files to keep them private
- Light and dark theme; English, Spanish and Galician

## Requirements

- Nextcloud 33 with the bundled Viewer app
- A browser with WebGL and WebAssembly. Very large federations are limited by browser memory.

## Installation

Copy the app into `apps/ifcviewer` (the built JavaScript is included) and enable it:

```bash
sudo -u www-data php occ app:enable ifcviewer
```

### File types

On installation the app adds these entries to `config/mimetypemapping.json`, keeping any existing ones, and updates the files already stored:

| Extension | MIME type |
|---|---|
| `.ifc` | `application/x-step` |
| `.ifcfed` | `application/x-ifcfed` |

If the config folder is read-only, add them by hand and run `occ files:scan --all`. Removing the app removes the entries.

### Optional: save a federation as a single IFC

This needs Python 3 with IfcOpenShell on the server:

```bash
sudo python3 -m venv /opt/ifcviewer-venv
sudo /opt/ifcviewer-venv/bin/pip install ifcopenshell==0.9.0.post1 ifcpatch==0.9.0
```

To use another location:

```bash
sudo -u www-data php occ config:app:set ifcviewer python --value=/path/to/python
```

The rest of the app works without it.

## Privacy

Model files stay on your Nextcloud server and are processed in your browser. The app does not send data to external services.

## Development

```bash
npm ci
npm run build:prod
```

Property groups are configured in `src/config/properties.json` (see `docs/properties-config.md`).

## Support and contributions

Report bugs and ideas in the [issue tracker](https://github.com/martinlois3/ifcviewer/issues). Pull requests are welcome.

## License

Copyright © Martin Lois. Licensed under the [GNU AGPL v3 or later](LICENSE).

Third-party components are listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## Support

Suggestions and bug reports: [GitHub issues](https://github.com/martinlois3/ifcviewer/issues) or martin.lois@ingenierosvigo.com.

If this app is useful to you, you can [buy me a coffee](https://ko-fi.com/martinlois).
