#!/usr/bin/env python3
"""Build per-locale and overall contact sheets for Google Play screenshot QA."""

from __future__ import annotations

import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


SLOTS = [
	'01-home',
	'02-lesson',
	'03-koch',
	'04-receive',
	'05-transmit',
	'06-translator',
	'07-daily',
	'08-progress',
]


def find_font(size: int) -> ImageFont.ImageFont:
	for candidate in (
		r'C:\Windows\Fonts\segoeuib.ttf',
		r'C:\Windows\Fonts\arialbd.ttf',
		r'C:\Windows\Fonts\segoeui.ttf',
	):
		if Path(candidate).is_file():
			return ImageFont.truetype(candidate, size=size)
	return ImageFont.load_default()


def sheet_for_locale(locale: str, shot_dir: Path, out_path: Path) -> None:
	thumbs: list[tuple[str, Image.Image]] = []
	for slot in SLOTS:
		path = shot_dir / locale / f'{slot}.png'
		if not path.is_file():
			continue
		im = Image.open(path).convert('RGB')
		im.thumbnail((180, 320), Image.Resampling.LANCZOS)
		thumbs.append((slot, im))
	if not thumbs:
		return
	cols = 4
	rows = (len(thumbs) + cols - 1) // cols
	pad = 16
	label_h = 28
	cell_w, cell_h = 180, 320
	canvas = Image.new(
		'RGB',
		(cols * cell_w + (cols + 1) * pad, rows * (cell_h + label_h) + (rows + 1) * pad + 36),
		(244, 247, 246),
	)
	draw = ImageDraw.Draw(canvas)
	title_font = find_font(22)
	label_font = find_font(14)
	draw.text((pad, 10), f'Morse Trainer Play screenshots — {locale}', font=title_font, fill=(10, 22, 48))
	for i, (slot, im) in enumerate(thumbs):
		r, c = divmod(i, cols)
		x = pad + c * (cell_w + pad)
		y = 40 + pad + r * (cell_h + label_h + pad)
		canvas.paste(im, (x + (cell_w - im.size[0]) // 2, y))
		draw.text((x, y + cell_h + 4), slot, font=label_font, fill=(10, 22, 48))
	out_path.parent.mkdir(parents=True, exist_ok=True)
	canvas.save(out_path, format='PNG', optimize=True)


def main() -> int:
	parser = argparse.ArgumentParser(description=__doc__)
	parser.add_argument(
		'--shot-root',
		type=Path,
		default=Path('release-artifacts/google-play/screenshots'),
	)
	parser.add_argument(
		'--out-root',
		type=Path,
		default=Path('release-artifacts/google-play/contact-sheets'),
	)
	parser.add_argument('--locale', action='append', dest='locales')
	args = parser.parse_args()
	locales = args.locales or sorted(
		p.name for p in args.shot_root.iterdir() if p.is_dir()
	)
	sheets = []
	for locale in locales:
		out = args.out_root / f'{locale}.png'
		sheet_for_locale(locale, args.shot_root, out)
		if out.is_file():
			sheets.append(out)
			print(f'OK {out}')
	if sheets:
		# Simple INDEX: stack locale sheets vertically.
		images = [Image.open(p).convert('RGB') for p in sheets]
		width = max(im.size[0] for im in images)
		height = sum(im.size[1] for im in images)
		index = Image.new('RGB', (width, height), (244, 247, 246))
		y = 0
		for im in images:
			index.paste(im, (0, y))
			y += im.size[1]
		index_path = args.out_root / 'INDEX.png'
		index.save(index_path, format='PNG', optimize=True)
		print(f'OK {index_path}')
	return 0


if __name__ == '__main__':
	raise SystemExit(main())
