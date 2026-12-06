#!/usr/bin/env python3
"""Prepare the Google Play listing icon from the approved Morse master.

Downscales `assets/icon_gpt.png` to 512×512 and fills the rounded-tile
white corners with the master's inner navy. Does not redesign artwork.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from PIL import Image


TARGET = 512
NAVY = (10, 22, 48, 255)


def _is_outer_white(pixel: tuple[int, int, int, int]) -> bool:
	r, g, b, a = pixel
	if a < 250:
		return True
	return r >= 245 and g >= 245 and b >= 245


def fill_square_corners(src: Image.Image) -> Image.Image:
	"""Replace connected near-white corner pixels with brand navy."""
	img = src.convert('RGBA')
	w, h = img.size
	px = img.load()
	visited = set()
	stack = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]
	while stack:
		x, y = stack.pop()
		if (x, y) in visited or x < 0 or y < 0 or x >= w or y >= h:
			continue
		visited.add((x, y))
		if not _is_outer_white(px[x, y]):
			continue
		px[x, y] = NAVY
		stack.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
	return img


def prepare_icon(src_path: Path, dst_path: Path) -> dict:
	src = Image.open(src_path)
	filled = fill_square_corners(src)
	if filled.size != (TARGET, TARGET):
		filled = filled.resize((TARGET, TARGET), Image.Resampling.LANCZOS)
	# Keep 32-bit PNG so Play can apply its own mask later.
	dst_path.parent.mkdir(parents=True, exist_ok=True)
	filled.save(dst_path, format='PNG', optimize=True)
	px = filled.load()
	corner_ok = True
	for cx, cy in ((0, 0), (TARGET - 1, 0), (0, TARGET - 1), (TARGET - 1, TARGET - 1)):
		r, g, b, a = px[cx, cy]
		if a < 250 or (r > 240 and g > 240 and b > 240):
			corner_ok = False
	size_kb = dst_path.stat().st_size / 1024
	return {
		'source': str(src_path),
		'output': str(dst_path),
		'width': TARGET,
		'height': TARGET,
		'mode': filled.mode,
		'size_kb': round(size_kb, 2),
		'max_kb': 1024,
		'pass_size': size_kb <= 1024,
		'corners_opaque_navy': corner_ok,
	}


def main() -> int:
	parser = argparse.ArgumentParser(description=__doc__)
	parser.add_argument('--src', type=Path, default=Path('assets/icon_gpt.png'))
	parser.add_argument(
		'--dst',
		type=Path,
		default=Path('release-artifacts/google-play/icon-512.png'),
	)
	args = parser.parse_args()
	if not args.src.is_file():
		print(f'Source missing: {args.src}', file=sys.stderr)
		return 1
	info = prepare_icon(args.src, args.dst)
	print(json.dumps(info, indent=2))
	if not info['corners_opaque_navy']:
		print('Corner fill failed; new graphical source required.', file=sys.stderr)
		return 3
	return 0 if info['pass_size'] else 2


if __name__ == '__main__':
	raise SystemExit(main())
