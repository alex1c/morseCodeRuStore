#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Validate Google Play listing metadata for all supported locales.

Checks character limits (Play Console Help, verified 2026-12-06), missing
locales, empty fields, required feature tokens, and prohibited claims.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LISTING_ROOT = ROOT / 'release-artifacts' / 'google-play' / 'listing'
sys.path.insert(0, str(Path(__file__).resolve().parent))
from listing_copy import (  # noqa: E402
	KEYWORDS,
	LISTINGS,
	LOCALES,
	REQUIRED_FULL_TOKENS,
)

TITLE_MAX = 30
SHORT_MAX = 80
FULL_MAX = 4000
REQUIRED_FILES = ('title.txt', 'short-description.txt', 'full-description.txt')

# Claims that must not appear in store copy for this product.
PROHIBITED_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
	(
		'ad_free',
		re.compile(
			r'\b(ad[-\s]?free|без\s+реклам|ohne\s+werbung|sans\s+publicit|'
			r'sin\s+anuncios|sem\s+anúncios|senza\s+pubblicit|bez\s+reklam|'
			r'reklams[ıi]z|tanpa\s+iklan)\b',
			re.I,
		),
	),
	(
		'ranking',
		re.compile(
			r'(#\s*1|\btop\s*#?\s*\d+|best\s+of\s+play|приложение\s+года|'
			r'n[ºo°]?\s*1\b|лучш(ее|ий)\s+приложение)',
			re.I,
		),
	),
	(
		'invented_hardware',
		re.compile(
			r'\b(qso\s+generator|usb\s+(key|paddle)|микрофонн(ый|ого)\s+декодер|'
			r'microphone\s+decoder|head\s+copy)\b',
			re.I,
		),
	),
	(
		'fake_social_proof',
		re.compile(
			r'\b(\d[\d\s,.]*\s*(downloads|installs|установок|скачиваний)|'
			r'award|награ\w+|editor[’\']?s\s+choice)\b',
			re.I,
		),
	),
]


def char_len(text: str) -> int:
	"""Play counts Unicode characters (full-width and half-width alike)."""
	return len(text)


def read_field(path: Path) -> str:
	"""Strip a single trailing newline; preserve inner paragraph breaks."""
	raw = path.read_text(encoding='utf-8')
	if raw.endswith('\n'):
		raw = raw[:-1]
	if raw.endswith('\r'):
		raw = raw[:-1]
	return raw


def validate_locale(locale: str) -> list[dict]:
	issues: list[dict] = []
	folder = LISTING_ROOT / locale
	if not folder.is_dir():
		return [{'locale': locale, 'code': 'missing_locale_dir', 'detail': str(folder)}]

	values: dict[str, str] = {}
	for name in REQUIRED_FILES:
		path = folder / name
		if not path.is_file():
			issues.append({'locale': locale, 'code': 'missing_file', 'detail': name})
			continue
		text = read_field(path)
		values[name] = text
		if not text.strip():
			issues.append({'locale': locale, 'code': 'empty_field', 'detail': name})

	title = values.get('title.txt', '')
	short = values.get('short-description.txt', '')
	full = values.get('full-description.txt', '')

	if title and char_len(title) > TITLE_MAX:
		issues.append({
			'locale': locale,
			'code': 'title_too_long',
			'detail': f'{char_len(title)}>{TITLE_MAX}',
		})
	if short and char_len(short) > SHORT_MAX:
		issues.append({
			'locale': locale,
			'code': 'short_too_long',
			'detail': f'{char_len(short)}>{SHORT_MAX}',
		})
	if full and char_len(full) > FULL_MAX:
		issues.append({
			'locale': locale,
			'code': 'full_too_long',
			'detail': f'{char_len(full)}>{FULL_MAX}',
		})

	combined = '\n'.join([title, short, full])
	for code, pattern in PROHIBITED_PATTERNS:
		if pattern.search(combined):
			issues.append({'locale': locale, 'code': 'prohibited_claim', 'detail': code})

	# Cross-check against the canonical source module when present.
	canonical = LISTINGS.get(locale)
	if canonical:
		mapping = {
			'title.txt': 'title',
			'short-description.txt': 'short',
			'full-description.txt': 'full',
		}
		for file_name, key in mapping.items():
			if file_name in values and values[file_name] != canonical[key]:
				issues.append({
					'locale': locale,
					'code': 'drift_from_canonical',
					'detail': file_name,
				})

	if locale in KEYWORDS:
		if not KEYWORDS[locale].get('primary'):
			issues.append({'locale': locale, 'code': 'missing_primary_keywords', 'detail': ''})

	for token in REQUIRED_FULL_TOKENS.get(locale, []):
		if token.lower() not in full.lower():
			issues.append({
				'locale': locale,
				'code': 'missing_feature_token',
				'detail': token,
			})

	return issues


def materialize() -> None:
	LISTING_ROOT.mkdir(parents=True, exist_ok=True)
	for locale, copy in LISTINGS.items():
		folder = LISTING_ROOT / locale
		folder.mkdir(parents=True, exist_ok=True)
		(folder / 'title.txt').write_text(copy['title'] + '\n', encoding='utf-8')
		(folder / 'short-description.txt').write_text(copy['short'] + '\n', encoding='utf-8')
		(folder / 'full-description.txt').write_text(copy['full'] + '\n', encoding='utf-8')


def build_report(issues: list[dict]) -> dict:
	counts: dict[str, dict[str, int]] = {}
	for locale in LOCALES:
		folder = LISTING_ROOT / locale
		title = read_field(folder / 'title.txt') if (folder / 'title.txt').is_file() else ''
		short = read_field(folder / 'short-description.txt') if (folder / 'short-description.txt').is_file() else ''
		full = read_field(folder / 'full-description.txt') if (folder / 'full-description.txt').is_file() else ''
		counts[locale] = {
			'title': char_len(title),
			'short': char_len(short),
			'full': char_len(full),
		}
	return {
		'overall_ok': len(issues) == 0,
		'limits': {'title': TITLE_MAX, 'short': SHORT_MAX, 'full': FULL_MAX},
		'locales_expected': LOCALES,
		'character_counts': counts,
		'issues': issues,
		'source': 'https://support.google.com/googleplay/android-developer/answer/9859152',
		'verified_on': '2026-12-06',
	}


def main() -> int:
	parser = argparse.ArgumentParser(description=__doc__)
	parser.add_argument(
		'--write',
		action='store_true',
		help='Rewrite listing/*.txt from listing_copy.py before validating',
	)
	parser.add_argument(
		'--json-out',
		type=Path,
		default=ROOT / 'release-artifacts' / 'google-play' / 'listing-validation.json',
	)
	args = parser.parse_args()

	if args.write:
		materialize()

	issues: list[dict] = []
	for locale in LOCALES:
		issues.extend(validate_locale(locale))

	# Fail if unexpected locale folders appear without a canonical entry.
	if LISTING_ROOT.is_dir():
		for child in sorted(LISTING_ROOT.iterdir()):
			if child.is_dir() and child.name not in LOCALES:
				issues.append({
					'locale': child.name,
					'code': 'unexpected_locale_dir',
					'detail': str(child),
				})

	report = build_report(issues)
	args.json_out.parent.mkdir(parents=True, exist_ok=True)
	args.json_out.write_text(
		json.dumps(report, ensure_ascii=False, indent=2) + '\n',
		encoding='utf-8',
	)

	print(json.dumps(report, ensure_ascii=False, indent=2))
	return 0 if report['overall_ok'] else 1


if __name__ == '__main__':
	raise SystemExit(main())
