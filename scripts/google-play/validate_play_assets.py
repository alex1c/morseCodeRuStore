#!/usr/bin/env python3
"""Validate Google Play visual assets (dimensions, mode, size, naming).

Automated checks do NOT equal visual verification.
G3.1.2 requires the EN pilot set only.
"""

from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image


LOCALES = ['en', 'ru', 'de', 'es', 'fr', 'pt-BR', 'it', 'pl', 'tr', 'id']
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


def check_icon(path: Path) -> dict:
	issues = []
	if not path.is_file():
		return {'path': str(path), 'ok': False, 'issues': ['missing']}
	im = Image.open(path)
	w, h = im.size
	size_kb = path.stat().st_size / 1024
	if (w, h) != (512, 512):
		issues.append(f'dims {w}x{h} != 512x512')
	if im.mode not in ('RGBA', 'RGB'):
		issues.append(f'mode {im.mode}')
	if size_kb > 1024:
		issues.append(f'size {size_kb:.1f}KB > 1024KB')
	px = im.convert('RGBA').load()
	for cx, cy in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
		r, g, b, a = px[cx, cy]
		if a < 250 or (r > 240 and g > 240 and b > 240):
			issues.append(f'corner gap/white at {(cx, cy)}')
	return {
		'path': str(path),
		'ok': not issues,
		'width': w,
		'height': h,
		'mode': im.mode,
		'size_kb': round(size_kb, 2),
		'issues': issues,
	}


def check_feature(path: Path) -> dict:
	issues = []
	if not path.is_file():
		return {'path': str(path), 'ok': False, 'issues': ['missing']}
	im = Image.open(path)
	w, h = im.size
	size_kb = path.stat().st_size / 1024
	if (w, h) != (1024, 500):
		issues.append(f'dims {w}x{h} != 1024x500')
	if im.mode != 'RGB':
		issues.append(f'mode {im.mode} (need RGB / no alpha)')
	if 'A' in im.getbands():
		issues.append('has alpha band')
	return {
		'path': str(path),
		'ok': not issues,
		'width': w,
		'height': h,
		'mode': im.mode,
		'size_kb': round(size_kb, 2),
		'issues': issues,
	}


def check_screenshot(path: Path) -> dict:
	issues = []
	if not path.is_file():
		return {'path': str(path), 'ok': False, 'issues': ['missing']}
	im = Image.open(path)
	w, h = im.size
	size_kb = path.stat().st_size / 1024
	if (w, h) != (1080, 1920):
		issues.append(f'dims {w}x{h} != 1080x1920')
	if im.mode != 'RGB':
		issues.append(f'mode {im.mode} (need 24-bit RGB)')
	if size_kb > 8 * 1024:
		issues.append(f'size {size_kb:.1f}KB > 8MB')
	return {
		'path': str(path),
		'ok': not issues,
		'width': w,
		'height': h,
		'mode': im.mode,
		'size_kb': round(size_kb, 2),
		'issues': issues,
	}


def main() -> int:
	parser = argparse.ArgumentParser(description=__doc__)
	parser.add_argument(
		'--root',
		type=Path,
		default=Path('release-artifacts/google-play'),
	)
	parser.add_argument(
		'--pilot-en',
		action='store_true',
		help='Validate icon, feature graphic, and EN screenshots only',
	)
	args = parser.parse_args()
	root: Path = args.root

	report = {
		'generated_at': datetime.now(timezone.utc).isoformat(),
		'requirements_verified_on': '2026-12-01',
		'official_sources': [
			'https://support.google.com/googleplay/android-developer/answer/9866151',
			'https://developer.android.com/distribute/google-play/resources/icon-design-specifications',
		],
		'icon': check_icon(root / 'icon-512.png'),
		'feature_graphic': check_feature(root / 'feature-graphic-1024x500.png'),
		'screenshots': {},
		'locale_completeness': {},
		'visual_verification': {
			'status': 'required_manual',
			'note': (
				'Automated validation does not mark images as visually verified. '
				'Inspect EN frames for debug chrome, demo ads, and caption fit.'
			),
		},
	}

	shot_root = root / 'screenshots'
	all_ok = report['icon']['ok'] and report['feature_graphic']['ok']
	locales = ['en'] if args.pilot_en else LOCALES

	for locale in LOCALES:
		if locale not in locales:
			report['locale_completeness'][locale] = {
				'expected': 0,
				'present': 0,
				'status': 'deferred_pending_owner_approval',
			}
			continue
		locale_dir = shot_root / locale
		present = []
		missing = []
		locale_shots = {}
		for slot in SLOTS:
			path = locale_dir / f'{slot}.png'
			info = check_screenshot(path)
			locale_shots[slot] = info
			if info['ok']:
				present.append(slot)
			else:
				missing.append(slot)
				all_ok = False
		report['screenshots'][locale] = locale_shots
		report['locale_completeness'][locale] = {
			'expected': len(SLOTS),
			'present': len(present),
			'missing': missing,
			'status': 'complete' if not missing else 'incomplete',
		}

	report['overall_ok'] = all_ok
	out = root / 'validation-report.json'
	out.write_text(json.dumps(report, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
	print(json.dumps({'overall_ok': all_ok, 'report': str(out)}, indent=2))
	return 0 if all_ok else 2


if __name__ == '__main__':
	raise SystemExit(main())
