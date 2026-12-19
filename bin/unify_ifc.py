#!/usr/bin/env python3
"""Une varios IFC en uno solo (federación -> IFC definitivo) para ifcviewer.

Uso: unify_ifc.py SALIDA.ifc ENTRADA1.ifc ENTRADA2.ifc [...] [--names N1 N2 ...]

Escribe en la salida estándar un JSON con el resultado y los avisos. No toca los originales.
Requiere ifcopenshell e ifcpatch (venv de ifcviewer).
"""
import json
import re
import sys
import unicodedata

import ifcopenshell
import ifcopenshell.util.unit
import ifcpatch

ELEVATION_TOLERANCE_M = 0.01


def norm(text):
    text = unicodedata.normalize('NFKD', str(text or '')).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', ' ', text.lower()).strip()


def storeys_of(path):
    """(nombre, cota en metros) de cada planta de un archivo."""
    model = ifcopenshell.open(path)
    scale = ifcopenshell.util.unit.calculate_unit_scale(model)
    result = []
    for storey in model.by_type('IfcBuildingStorey'):
        if norm(storey.Name).startswith('elementos sin planta'):
            continue  # planta ficticia que crea TeKton3D para elementos sin planta
        elevation = storey.Elevation
        result.append((storey.Name or storey.LongName or '', None if elevation is None else float(elevation) * scale))
    return result


def check_storeys(paths, names):
    warnings = []
    per_file = {names[i]: storeys_of(path) for i, path in enumerate(paths)}
    by_key = {}
    for file, storeys in per_file.items():
        for name, elevation in storeys:
            by_key.setdefault(norm(name), []).append((file, name, elevation))
    multi = len(paths) > 1
    for key, items in by_key.items():
        files = {f for f, _, _ in items}
        label = items[0][1] or '(sin nombre)'
        if multi and len(files) < len(paths):
            missing = [n for n in names if n not in files]
            warnings.append({'type': 'storey-name', 'storey': label, 'files': sorted(files), 'missing': missing,
                             'message': f'La planta "{label}" no existe en: {", ".join(missing)}'})
        spreads = [e for _, _, e in items if e is not None]
        if len(spreads) > 1 and max(spreads) - min(spreads) > ELEVATION_TOLERANCE_M:
            detail = ', '.join(f'{f}: {e:.3f} m' for f, _, e in items if e is not None)
            warnings.append({'type': 'storey-elevation', 'storey': label,
                             'message': f'La planta "{label}" tiene cotas distintas ({detail})'})
    # Plantas con distinto nombre y misma cota: probable error de nomenclatura
    by_elev = {}
    for file, storeys in per_file.items():
        for name, elevation in storeys:
            if elevation is not None:
                by_elev.setdefault(round(elevation, 2), set()).add((norm(name), name))
    for elevation, variants in by_elev.items():
        if len({v[0] for v in variants}) > 1:
            shown = ', '.join(sorted(f'"{v[1]}"' for v in variants))
            warnings.append({'type': 'storey-same-elevation', 'storey': shown,
                             'message': f'A la cota {elevation:.2f} m hay plantas con nombres distintos: {shown}'})
    return warnings


def move_children(model, duplicate, keeper):
    for rel in list(model.get_inverse(duplicate)):
        if rel.is_a('IfcRelAggregates') and rel.RelatingObject == duplicate:
            existing = next((r for r in model.get_inverse(keeper) if r.is_a('IfcRelAggregates') and r.RelatingObject == keeper), None)
            if existing:
                existing.RelatedObjects = tuple(existing.RelatedObjects) + tuple(rel.RelatedObjects)
                model.remove(rel)
            else:
                rel.RelatingObject = keeper
        elif rel.is_a('IfcRelContainedInSpatialStructure') and rel.RelatingStructure == duplicate:
            rel.RelatingStructure = keeper
        elif rel.is_a('IfcRelSpaceBoundary') or rel.is_a('IfcRelReferencedInSpatialStructure'):
            pass


def drop_empty_rels(model):
    for rel_type in ('IfcRelAggregates', 'IfcRelContainedInSpatialStructure', 'IfcRelDefinesByProperties'):
        for rel in list(model.by_type(rel_type)):
            attr = 'RelatedElements' if rel.is_a('IfcRelContainedInSpatialStructure') else 'RelatedObjects'
            if not getattr(rel, attr):
                model.remove(rel)


def unify_spatial(model):
    """Deja un solo IfcSite, un IfcBuilding por nombre y una planta por nombre y edificio."""
    stats = {'sites': 0, 'buildings': 0, 'storeys': 0}

    def merge_group(entities, key):
        groups = {}
        for entity in entities:
            groups.setdefault(key(entity), []).append(entity)
        removed = 0
        for items in groups.values():
            keeper, *duplicates = items
            for duplicate in duplicates:
                move_children(model, duplicate, keeper)
                model.remove(duplicate)
                removed += 1
        return removed

    sites = model.by_type('IfcSite')
    stats['sites'] = merge_group(sites, lambda e: 0)
    # Un edificio por nombre (las instalaciones suelen llamarse igual que la arquitectura)
    buildings = model.by_type('IfcBuilding')
    names = {norm(b.Name) for b in buildings}
    if len(buildings) > 1 and len(names) == 1:
        stats['buildings'] = merge_group(buildings, lambda e: norm(e.Name))
    else:
        stats['buildings'] = merge_group(buildings, lambda e: norm(e.Name))
    # Plantas por nombre dentro de su edificio
    def storey_key(storey):
        parent = None
        for rel in model.get_inverse(storey):
            if rel.is_a('IfcRelAggregates') and storey in rel.RelatedObjects:
                parent = rel.RelatingObject.id()
        return (parent, norm(storey.Name or storey.LongName))
    stats['storeys'] = merge_group(model.by_type('IfcBuildingStorey'), storey_key)
    drop_empty_rels(model)
    return stats


def main():
    args = sys.argv[1:]
    names = []
    if '--names' in args:
        index = args.index('--names')
        names = args[index + 1:]
        args = args[:index]
    output, inputs = args[0], args[1:]
    if not inputs:
        raise SystemExit('Faltan archivos de entrada')
    names = names if len(names) == len(inputs) else [p.rsplit('/', 1)[-1] for p in inputs]

    warnings = check_storeys(inputs, names)

    base = ifcopenshell.open(inputs[0])
    if len(inputs) > 1:
        merged = ifcpatch.execute({'input': inputs[0], 'file': base, 'recipe': 'MergeProjects', 'arguments': [inputs[1:]]})
    else:
        merged = base
    stats = unify_spatial(merged)
    ifcpatch.write(merged, output)
    print(json.dumps({'ok': True, 'warnings': warnings, 'unified': stats,
                      'elements': len(merged.by_type('IfcProduct'))}, ensure_ascii=False))


if __name__ == '__main__':
    main()
