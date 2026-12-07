#!/usr/bin/env python3
"""Compose Google Play phone screenshots (1080x1920).

Design system after G3.1.2 visual review:
- Full navy canvas #0A1630 with gold accents #FFC65A.
- Large marketing headline in 1-2 lines; layout stays fixed for all locales.
- Real cropped UI sits in a minimalist smartphone frame.
- Useful app chrome is shown as large as the frame allows.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


NAVY = (10, 22, 48)  # #0A1630
NAVY_FRAME = (18, 34, 68)
GOLD = (255, 198, 90)  # #FFC65A
WHITE = (255, 255, 255)

OUT_W = 1080
OUT_H = 1920

# Fixed headline band so long translations keep the same phone geometry.
HEADLINE_TOP = 64
HEADLINE_BOTTOM = 332
HEADLINE_SIDE = 72
HEADLINE_MAX_LINES = 2

PHONE_TOP = 360
PHONE_BOTTOM = 1884
PHONE_SIDE = 48
BEZEL = 14
BEZEL_TOP = 30
SCREEN_RADIUS = 42
FRAME_RADIUS = 56


def load_captions(path: Path) -> dict:
	with path.open(encoding='utf-8') as f:
		return json.load(f)


def find_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
	"""Prefer a Unicode-capable bold font for all 10 locales."""
	candidates = [
		r'C:\Windows\Fonts\segoeuib.ttf',
		r'C:\Windows\Fonts\arialbd.ttf',
		r'C:\Windows\Fonts\calibrib.ttf',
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


def fit_headline(
	draw: ImageDraw.ImageDraw,
	text: str,
	max_width: int,
) -> tuple[ImageFont.ImageFont, list[str], int]:
	"""Keep the headline large, but never exceed two lines."""
	font_size = 78
	while font_size >= 40:
		font = find_font(font_size)
		lines = wrap_text(draw, text, font, max_width)
		if len(lines) <= HEADLINE_MAX_LINES:
			return font, lines, font_size
		font_size -= 2
	font = find_font(40)
	return font, wrap_text(draw, text, font, max_width)[:HEADLINE_MAX_LINES], 40


def _row_is_demo_banner(img: Image.Image, y: int) -> bool:
	"""Detect the yellow demo-ad strip without depending on banner copy."""
	w, _ = img.size
	yellow = 0
	samples = 0
	px = img.load()
	for x in range(0, w, 12):
		r, g, b = px[x, y][:3]
		samples += 1
		# Yandex demo creatives use a bright yellow promo tile, not a flat banner.
		if r > 200 and g > 150 and b < 120 and r > b + 70:
			yellow += 1
	return samples > 0 and yellow / samples >= 0.08


def detect_content_crop(img: Image.Image) -> tuple[int, int, int, int]:
	"""Crop status bar and bottom system/ad chrome, keep useful UI."""
	w, h = img.size
	top = 88 if h >= 1800 else 0
	bottom = h
	# Find the demo banner before dropping system navigation. The yellow
	# promo tile sits above the gesture bar and is easy to miss after a
	# shallow nav crop.
	scan_from = max(top, h - 420)
	banner_rows = [
		y for y in range(h - 1, scan_from, -2) if _row_is_demo_banner(img, y)
	]
	if banner_rows:
		# Use the highest yellow promo row; white gaps inside the creative
		# must not stop the crop early.
		bottom = max(top + 200, min(banner_rows) - 12)
	else:
		# No banner: only remove the gesture / 3-button strip.
		bottom -= 108 if h >= 1800 else 0
	return (0, top, w, bottom)


def fit_ui_into_screen(ui: Image.Image, max_w: int, max_h: int) -> Image.Image:
	"""Scale UI to fill the phone screen without stretching."""
	uw, uh = ui.size
	scale = min(max_w / uw, max_h / uh)
	nw = max(1, int(round(uw * scale)))
	nh = max(1, int(round(uh * scale)))
	return ui.resize((nw, nh), Image.Resampling.LANCZOS)


def draw_headline(canvas: Image.Image, caption: str) -> dict:
	draw = ImageDraw.Draw(canvas)
	max_width = OUT_W - 2 * HEADLINE_SIDE
	font, lines, font_size = fit_headline(draw, caption, max_width)
	gap = 12
	heights = []
	total_h = 0
	for line in lines:
		bbox = draw.textbbox((0, 0), line, font=font)
		lh = bbox[3] - bbox[1]
		heights.append(lh)
		total_h += lh
	total_h += gap * (len(lines) - 1)
	y = HEADLINE_TOP + max(0, (HEADLINE_BOTTOM - HEADLINE_TOP - total_h - 28) // 2)
	for i, line in enumerate(lines):
		bbox = draw.textbbox((0, 0), line, font=font)
		tw = bbox[2] - bbox[0]
		x = (OUT_W - tw) // 2
		draw.text((x, y), line, font=font, fill=WHITE)
		y += heights[i] + gap
	# Gold accent rule keeps every locale on the same visual rhythm.
	rule_w = 168
	rule_y = HEADLINE_BOTTOM - 18
	draw.rounded_rectangle(
		((OUT_W - rule_w) // 2, rule_y, (OUT_W + rule_w) // 2, rule_y + 6),
		radius=3,
		fill=GOLD,
	)
	return {
		'lines': lines,
		'font_size': font_size,
		'line_count': len(lines),
	}


def draw_phone_frame(canvas: Image.Image, ui: Image.Image) -> tuple[int, int, int, int]:
	"""Place the cropped UI inside a thin smartphone bezel."""
	frame = (
		PHONE_SIDE,
		PHONE_TOP,
		OUT_W - PHONE_SIDE,
		PHONE_BOTTOM,
	)
	draw = ImageDraw.Draw(canvas)
	draw.rounded_rectangle(frame, radius=FRAME_RADIUS, fill=NAVY_FRAME)
	draw.rounded_rectangle(frame, radius=FRAME_RADIUS, outline=GOLD, width=4)

	screen = (
		frame[0] + BEZEL,
		frame[1] + BEZEL_TOP,
		frame[2] - BEZEL,
		frame[3] - BEZEL,
	)
	screen_w = screen[2] - screen[0]
	screen_h = screen[3] - screen[1]
	fitted = fit_ui_into_screen(ui, screen_w, screen_h)
	fw, fh = fitted.size
	ox = screen[0] + (screen_w - fw) // 2
	oy = screen[1]

	# Dark screen well behind the real UI, then rounded clip.
	well = Image.new('RGB', (screen_w, screen_h), (244, 247, 246))
	well.paste(fitted, ((screen_w - fw) // 2, 0))
	mask = Image.new('L', (screen_w, screen_h), 0)
	ImageDraw.Draw(mask).rounded_rectangle(
		(0, 0, screen_w, screen_h),
		radius=SCREEN_RADIUS,
		fill=255,
	)
	canvas.paste(well, (screen[0], screen[1]), mask)

	# Minimal speaker slit sits in the top bezel, above the real UI.
	slit_w = 88
	slit_y = frame[1] + 12
	draw.rounded_rectangle(
		((OUT_W - slit_w) // 2, slit_y, (OUT_W + slit_w) // 2, slit_y + 6),
		radius=3,
		fill=GOLD,
	)
	return (ox, oy, fw, fh)


def compose_one(raw_path: Path, caption: str, out_path: Path) -> dict:
	raw = Image.open(raw_path).convert('RGB')
	ui = raw.crop(detect_content_crop(raw))

	canvas = Image.new('RGB', (OUT_W, OUT_H), NAVY)
	headline = draw_headline(canvas, caption)
	draw_phone_frame(canvas, ui)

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
		'headline_lines': headline['lines'],
		'headline_size': headline['font_size'],
		'size_kb': round(out_path.stat().st_size / 1024, 2),
	}


def measure_captions(data: dict) -> list[dict]:
	"""Check that every locale headline fits the shared 1-2 line band."""
	probe = Image.new('RGB', (OUT_W, OUT_H), NAVY)
	draw = ImageDraw.Draw(probe)
	rows = []
	max_width = OUT_W - 2 * HEADLINE_SIDE
	for slot in data['meta']['slots']:
		for locale in data['meta']['locales']:
			caption = data['captions'][slot][locale]
			font, lines, size = fit_headline(draw, caption, max_width)
			rows.append({
				'slot': slot,
				'locale': locale,
				'caption': caption,
				'lines': lines,
				'font_size': size,
				'ok': len(lines) <= HEADLINE_MAX_LINES,
			})
	return rows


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
	parser.add_argument(
		'--measure-captions',
		action='store_true',
		help='Print headline fit for all locales without writing images',
	)
	args = parser.parse_args()
	data = load_captions(args.captions)
	if args.measure_captions:
		rows = measure_captions(data)
		bad = [row for row in rows if not row['ok']]
		print(json.dumps({'checked': len(rows), 'overflow': bad}, ensure_ascii=False, indent=2))
		return 1 if bad else 0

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
			print(
				f'OK {locale}/{slot} -> {out} '
				f'({info["size_kb"]} KB, {info["headline_size"]}px, '
				f'{len(info["headline_lines"])} lines)'
			)

	if errors:
		for e in errors:
			print(f'ERR {e}', file=sys.stderr)
	return 1 if errors and not results else 0


if __name__ == '__main__':
	raise SystemExit(main())
