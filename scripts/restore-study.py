#!/usr/bin/env python3
"""Rebuild one archived source study without Git history or network."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import sys

root = Path(__file__).resolve().parents[1]
data = json.loads((root / 'studies' / 'inventory.json').read_text(encoding='utf-8'))
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('study', nargs='?', help='study name from --list')
parser.add_argument('destination', nargs='?', type=Path, help='new empty directory, outside this project')
parser.add_argument('--list', action='store_true', help='show all available studies')
args = parser.parse_args()
if args.list or not args.study:
    print('\n'.join(data['studies']))
    sys.exit(0)
if args.study not in data['studies'] or not args.destination:
    parser.error('Choose a known study and a new destination directory.')
out = args.destination.resolve()
if out == root or root in out.parents or out in root.parents or (out.exists() and (not out.is_dir() or any(out.iterdir()))):
    parser.error('Destination must be empty, outside this source tree.')
def inside(base, rel):
    if Path(rel).is_absolute() or '..' in Path(rel).parts or '.git' in Path(rel).parts:
        raise SystemExit('Unsafe path in study index.')
    path = (base / rel).resolve()
    if base not in path.parents:
        raise SystemExit('Path escapes source or destination.')
    return path
files = dict(data['baseline'])
files.update(data['studies'][args.study])
out.mkdir(parents=True, exist_ok=True)
for rel, blob in sorted(files.items()):
    if blob is None:
        continue
    storage = inside(root, data['files'][blob])
    payload = storage.read_bytes()
    if hashlib.sha1(b'blob ' + str(len(payload)).encode('ascii') + b'\0' + payload).hexdigest() != blob:
        raise SystemExit(f'Study source has changed: {rel}. Start from an unmodified source bundle.')
    dest = inside(out, rel)
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(payload)
    if rel.endswith('.sh'):
        dest.chmod(0o755)
print(f'Restored {sum(v is not None for v in files.values())} source files. No Git history. Historical workflows may need excluded media.')
