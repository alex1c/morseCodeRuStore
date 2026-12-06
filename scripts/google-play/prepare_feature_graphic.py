#!/usr/bin/env python3
"""Build the language-independent Google Play feature graphic (1024×500).

Uses the approved telegraph-key master plus a Morse pulse motif.
No localized words, store badges, or CTAs.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

from prepare_play_icon import fill_square_corners


TARGET_W = 1024
TARGET_H = 500
NAVY = (10, 22, 48)
NAVY_DEEP = (4, 12, 28)
AMBER = (255, 196, 72)


def paint_background() -> Image.Image:
	"""Navy radial wash so the graphic is not a flat white/gray bleed."""
	img = Image.new('RGB', (TARGET_W, TARGET_H), NAVY)
	px = img.load()
	cx, cy = TARGET_W * 0.62, TARGET_H * 0.52
	max_r = (TARGET_W ** 2 + TARGET_H ** 2) ** 0.5
	for y in range(TARGET_H):
		for x in range(TARGET_W):
			t = min(1.0, (((x - cx) ** 2 + (y - cy) ** 2) ** 0.5) / (max_r * 0.55))
			r = int(18 * (1 - t) + NAVY_DEEP[0] * t)
			g = int(48 * (1 - t) + NAVY_DEEP[1] * t)
			b = int(92 * (1 - t) + NAVY_DEEP[2] * t)
			px[x, y] = (r, g, b)
	return img


def draw_pulse(draw: ImageDraw.ImageDraw) -> None:
	"""Language-independent Morse pulse: three dots and a dash."""
	y = 168
	x = 92
	for _ in range(3):
		draw.ellipse((x, y, x + 36, y + 36), fill=AMBER)
		x += 58
	draw.rounded_rectangle((x + 8, y + 6, x + 128, y + 30), radius=12, fill=AMBER)


def compose(src_path: Path, dst_path: Path) -> dict:
	canvas = paint_background()
	master = fill_square_corners(Image.open(src_path))
	# Keep the key as a supporting motif, not a stretched listing icon.
	key = master.resize((430, 430), Image.Resampling.LANCZOS)
	# Soft drop so the key sits in the navy field without a white tile.
	shadow = Image.new('RGBA', (key.size[0] + 24, key.size[1] + 24), (0, 0, 0, 0))
	ImageDraw.Draw(shadow).rounded_rectangle(
		(12, 16, key.size[0] + 8, key.size[1] + 12),
		radius=48,
		fill=(0, 0, 0, 70),
	)
	shadow = shadow.filter(ImageFilter.GaussianBlur(radius=8))
	canvas.paste(shadow.convert('RGB'), (548, 28), shadow.split()[-1])
	canvas.paste(key.convert('RGB'), (556, 36), key.split()[-1])
	draw = ImageDraw.Draw(canvas)
	draw_pulse(draw)
	# Decorative rings echo the master without adding copy.
	draw.ellipse((70, 250, 250, 430), outline=(40, 120, 190), width=4)
	draw.ellipse((96, 276, 224, 404), outline=(28, 90, 150), width=3)

	dst_path.parent.mkdir(parents=True, exist_ok=True)
	rgb = canvas.convert('RGB')
	rgb.save(dst_path, format='PNG', optimize=True)
	size_kb = dst_path.stat().st_size / 1024
	return {
		'source': str(src_path),
		'output': str(dst_path),
		'width': TARGET_W,
		'height': TARGET_H,
		'mode': rgb.mode,
		'has_alpha': False,
		'size_kb': round(size_kb, 2),
	}


def main() -> int:
	parser = argparse.ArgumentParser(description=__doc__)
	parser.add_argument('--src', type=Path, default=Path('assets/icon_gpt.png'))
	parser.add_argument(
		'--dst',
		type=Path,
		default=Path('release-artifacts/google-play/feature-graphic-1024x500.png'),
	)
	args = parser.parse_args()
	if not args.src.is_file():
		print(f'Source missing: {args.src}', file=sys.stderr)
		return 1
	info = compose(args.src, args.dst)
	print(json.dumps(info, indent=2))
	return 0


if __name__ == '__main__':
	raise SystemExit(main())
