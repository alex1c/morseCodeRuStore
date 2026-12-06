#!/usr/bin/env python3
"""Compose Google Play phone screenshots (1080x1920) with localized captions.

Design system (G3.1.2):
- Actual app UI dominates; caption band stays under ~20% of height.
- Navy ForestMusic caption band; no fake UI.
- Crop status bar and demo ad / system nav from masters.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


NAVY = (10, 22, 48)  # #0A1630
NAVY_ACCENT = (24, 78, 132)
BG = (244, 247, 246)  # #F4F7F6
WHITE = (255, 255, 255)

OUT_W = 1080
OUT_H = 1920
CAPTION_H = 220
UI_GAP = 12
UI_TOP = CAPTION_H + UI_GAP
UI_BOTTOM = OUT_H - 16
UI_SIDE = 16


def load_captions(path: Path) -> dict:
	with path.open(encoding='utf-8') as f:
		return json.load(f)


def find_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
	"""Prefer a Unicode-capable bold font available on Windows."""
	candidates = [
		r'C:\Windows\Fonts\segoeuib.ttf',
		r'C:\Windows\Fonts\arialbd.ttf',
		r'C:\Windows\Fonts\arial.ttf',
		r'C:\Windows\Fonts\segoeui.ttf',
	]
	for candidate in candidates:
		p = Path(candidate)
		if p.is_file():
			return ImageFont.truetype(str(p), size=size)
	return ImageFont.load_default()


def wrap_text(
	draw: ImageDraw.ImageDraw,
	text: str,
	font: ImageFont.ImageFont,
	max_width: int,
) -> list[str]:
	words = text.split()
	if not words:
		return ['']
	lines: list[str] = []
	current = words[0]
	for word in words[1:]:
		trial = f'{current} {word}'
		bbox = draw.textbbox((0, 0), trial, font=font)
		if bbox[2] - bbox[0] <= max_width:
			current = trial
		else:
			lines.append(current)
			current = word
	lines.append(current)
	return lines


def detect_content_crop(img: Image.Image) -> tuple[int, int, int, int]:
	"""Crop status bar, demo banner and system nav from 1080x1920 masters."""
	w, h = img.size
	top = 72 if h >= 1900 else 0
	bottom_cut = 420 if h >= 1900 else 0
	if h >= 2300:
		bottom_cut = 560
	return (0, top, w, h - bottom_cut)


def fit_ui_into_panel(ui: Image.Image, max_w: int, max_h: int) -> Image.Image:
	"""Scale UI to fit panel without stretching."""
	uw, uh = ui.size
	scale = min(max_w / uw, max_h / uh)
	nw = max(1, int(round(uw * scale)))
	nh = max(1, int(round(uh * scale)))
	return ui.resize((nw, nh), Image.Resampling.LANCZOS)


def compose_one(raw_path: Path, caption: str, out_path: Path) -> dict:
	raw = Image.open(raw_path).convert('RGB')
	ui = raw.crop(detect_content_crop(raw))

	canvas = Image.new('RGB', (OUT_W, OUT_H), BG)
	draw = ImageDraw.Draw(canvas)
	draw.rectangle((0, 0, OUT_W, CAPTION_H), fill=NAVY)
	draw.rectangle((0, CAPTION_H - 8, OUT_W, CAPTION_H), fill=NAVY_ACCENT)

	font_size = 52
	font = find_font(font_size)
	max_text_w = OUT_W - 80
	lines = wrap_text(draw, caption, font, max_text_w)
	while (len(lines) > 2 or font_size > 48) and font_size > 36:
		trial_font = find_font(font_size - 2)
		trial_lines = wrap_text(draw, caption, trial_font, max_text_w)
		font_size -= 2
		font = trial_font
		lines = trial_lines
		if len(lines) <= 2 and font_size <= 48:
			break

	line_heights = []
	total_h = 0
	for line in lines:
		bbox = draw.textbbox((0, 0), line, font=font)
		lh = bbox[3] - bbox[1]
		line_heights.append(lh)
		total_h += lh
	gap = 10
	total_h += gap * (len(lines) - 1)
	y = (CAPTION_H - 8 - total_h) // 2
	for i, line in enumerate(lines):
		bbox = draw.textbbox((0, 0), line, font=font)
		tw = bbox[2] - bbox[0]
		x = (OUT_W - tw) // 2
		draw.text((x, y), line, font=font, fill=WHITE)
		y += line_heights[i] + gap

	panel_w = OUT_W - 2 * UI_SIDE
	panel_h = UI_BOTTOM - UI_TOP
	fitted = fit_ui_into_panel(ui, panel_w, panel_h)
	fw, fh = fitted.size
	ox = UI_SIDE + (panel_w - fw) // 2
	oy = UI_TOP
	if oy + fh > UI_BOTTOM:
		oy = max(UI_TOP, UI_BOTTOM - fh)

	shadow = Image.new('RGBA', (fw + 12, fh + 12), (0, 0, 0, 0))
	sdraw = ImageDraw.Draw(shadow)
	sdraw.rounded_rectangle(
		(6, 6, fw + 6, fh + 6),
		radius=22,
		fill=(10, 22, 48, 36),
	)
	canvas.paste(
		Image.alpha_composite(
			Image.new('RGBA', shadow.size, (0, 0, 0, 0)),
			shadow,
		).convert('RGB'),
		(ox - 6, oy - 2),
		shadow.split()[-1],
	)

	mask = Image.new('L', (fw, fh), 0)
	ImageDraw.Draw(mask).rounded_rectangle((0, 0, fw, fh), radius=20, fill=255)
	canvas.paste(fitted, (ox, oy), mask)

	out_path.parent.mkdir(parents=True, exist_ok=True)
	rgb = canvas.convert('RGB')
	rgb.save(out_path, format='PNG', optimize=True)
	return {
		'raw': str(raw_path),
		'output': str(out_path),
		'width': OUT_W,
		'height': OUT_H,
		'mode': 'RGB',
		'caption': caption,
		'caption_ratio': round(CAPTION_H / OUT_H, 3),
		'size_kb': round(out_path.stat().st_size / 1024, 2),
	}


def main() -> int:
	parser = argparse.ArgumentParser(description=__doc__)
	parser.add_argument('--raw-root', type=Path, default=Path('release-artifacts/google-play/raw'))
	parser.add_argument(
		'--out-root',
		type=Path,
		default=Path('release-artifacts/google-play/screenshots'),
	)
	parser.add_argument(
		'--captions',
		type=Path,
		default=Path('scripts/google-play/captions.json'),
	)
	parser.add_argument('--locale', action='append', dest='locales')
	parser.add_argument('--slot', action='append', dest='slots')
	args = parser.parse_args()
	data = load_captions(args.captions)
	slots = args.slots or data['meta']['slots']
	locales = args.locales
	if not locales:
		locales = sorted(
			p.name for p in args.raw_root.iterdir() if p.is_dir() and not p.name.startswith('_')
		)

	results = []
	errors = []
	for locale in locales:
		for slot in slots:
			raw = args.raw_root / locale / f'{slot}.png'
			if not raw.is_file():
				errors.append(f'missing raw: {raw}')
				continue
			caption = data['captions'][slot][locale]
			out = args.out_root / locale / f'{slot}.png'
			info = compose_one(raw, caption, out)
			results.append(info)
			print(f'OK {locale}/{slot} -> {out} ({info["size_kb"]} KB)')

	if errors:
		for e in errors:
			print(f'ERR {e}', file=sys.stderr)
	return 1 if errors and not results else 0


if __name__ == '__main__':
	raise SystemExit(main())
