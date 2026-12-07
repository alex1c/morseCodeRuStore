#!/usr/bin/env python3
"""Load Play screenshot navigation labels from the app catalogs."""

from __future__ import annotations

import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
DICT_DIR = ROOT / 'src' / 'i18n' / 'dictionaries'
LOCALES = ['en', 'ru', 'de', 'es', 'fr', 'pt-BR', 'it', 'pl', 'tr', 'id']

# Keys required to drive the real localized QA UI.
NEEDED_KEYS = (
	'app.displayName',
	'common.home',
	'common.start',
	'common.next',
	'home.learning.start',
	'home.learning.continue',
	'home.settings',
	'home.receive',
	'home.transmit',
	'home.stats',
	'home.translator',
	'nav.koch',
	'nav.settings',
	'settings.farnsworth',
	'transmit.start',
	'lesson.questionOf',
	'lesson.nextQuestion',
	'lesson.introStage',
	'stats.emptyTitle',
	'consent.continue',
	'consent.declineOptional',
	'daily.mixBeginner',
)

NATIVE_NAMES = {
	'en': 'English',
	'ru': 'Русский',
	'de': 'Deutsch',
	'es': 'Español',
	'fr': 'Français',
	'pt-BR': 'Português (Brasil)',
	'it': 'Italiano',
	'pl': 'Polski',
	'tr': 'Türkçe',
	'id': 'Bahasa Indonesia',
}

_ENTRY = re.compile(
	r"""['"]([^'"]+)['"]\s*:\s*(['"])(.*?)\2""",
	re.DOTALL,
)


def _catalog_path(locale: str) -> Path:
	name = 'pt-BR.ts' if locale == 'pt-BR' else f'{locale}.ts'
	return DICT_DIR / name


def load_catalog(locale: str) -> dict[str, str]:
	text = _catalog_path(locale).read_text(encoding='utf-8')
	entries: dict[str, str] = {}
	for key, _quote, value in _ENTRY.findall(text):
		entries[key] = (
			value.replace('\\n', '\n').replace("\\'", "'").replace('\\"', '"')
		)
	missing = [key for key in NEEDED_KEYS if key not in entries]
	if missing:
		raise RuntimeError(f'{locale} catalog missing keys: {missing}')
	return entries


def labels_for(locale: str) -> dict[str, str]:
	catalog = load_catalog(locale)
	labels = {key: catalog[key] for key in NEEDED_KEYS}
	labels['nativeName'] = NATIVE_NAMES[locale]
	# Question templates become a detectable prefix, e.g. "Question ".
	labels['questionPrefix'] = catalog['lesson.questionOf'].split('{', 1)[0]
	return labels


def all_labels() -> dict[str, dict[str, str]]:
	return {locale: labels_for(locale) for locale in LOCALES}
