#!/usr/bin/env python3
"""Capture localized Google Play screenshots from the QA package.

Switches the in-app language, keeps saved lesson progress, and writes
raw 1080x1920 masters. Does not seed production data or change ads,
consent policy, or the Play production gate.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import time
from pathlib import Path

import uiautomator2 as u2

from locale_labels import LOCALES, all_labels


PKG = 'com.calculatorplatform.morsecodetrainer.qa'
ACTIVITY = f'{PKG}/com.calculatorplatform.morsecodetrainer.MainActivity'
ROOT = Path(__file__).resolve().parents[2]
RAW_ROOT = ROOT / 'release-artifacts' / 'google-play' / 'raw'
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


def adb(serial: str, *args: str) -> subprocess.CompletedProcess[str]:
	return subprocess.run(
		['adb', '-s', serial, *args],
		check=False,
		text=True,
		capture_output=True,
	)


def collapse_overlays(serial: str) -> None:
	"""Close the shade and leave accidental YouTube consent screens."""
	adb(serial, 'shell', 'cmd', 'statusbar', 'collapse')
	focus = adb(serial, 'shell', 'dumpsys', 'window').stdout
	if 'com.google.android.youtube' in focus:
		adb(serial, 'shell', 'am', 'force-stop', 'com.google.android.youtube')
		adb(serial, 'shell', 'am', 'start', '-n', ACTIVITY)
		time.sleep(1.0)
		adb(serial, 'shell', 'cmd', 'statusbar', 'collapse')


def visible_texts(d: u2.Device) -> list[str]:
	xml = d.dump_hierarchy()
	texts: list[str] = []
	for chunk in xml.split('text="')[1:]:
		value = chunk.split('"', 1)[0]
		if value:
			texts.append(value)
	return texts


def click_exact(d: u2.Device, text: str, timeout: float = 1.2) -> bool:
	obj = d(text=text)
	if not obj.exists(timeout=timeout):
		return False
	try:
		bounds = obj.info['bounds']
		d.click(
			(bounds['left'] + bounds['right']) // 2,
			(bounds['top'] + bounds['bottom']) // 2,
		)
	except Exception:  # noqa: BLE001
		obj.click()
	time.sleep(0.5)
	return True


def click_nth(d: u2.Device, text: str, index: int = 0, timeout: float = 1.5) -> bool:
	obj = d(text=text)
	if not obj.exists(timeout=timeout):
		return False
	try:
		target = obj[index]
		bounds = target.info['bounds']
		d.click(
			(bounds['left'] + bounds['right']) // 2,
			(bounds['top'] + bounds['bottom']) // 2,
		)
	except Exception:  # noqa: BLE001
		return click_exact(d, text, timeout=0.4)
	time.sleep(0.55)
	return True


def scroll_to(d: u2.Device, text: str, swipes: int = 8) -> bool:
	if d(text=text).exists(timeout=0.5):
		return True
	for _ in range(swipes):
		d.swipe(0.5, 0.78, 0.5, 0.32, 0.2)
		time.sleep(0.3)
		if d(text=text).exists(timeout=0.35):
			return True
	return False


def scroll_home_top(d: u2.Device) -> None:
	for _ in range(4):
		d.swipe(0.5, 0.28, 0.5, 0.82, 0.18)
		time.sleep(0.22)


def dismiss_app_overlays(d: u2.Device, labels: dict[str, str]) -> None:
	"""Dismiss first-run consent without changing the stored policy path."""
	for text in (
		labels['consent.declineOptional'],
		labels['consent.continue'],
		'Decline optional choices',
		'Continue',
		'Отклонить необязательное',
		'Продолжить',
		labels['common.home'],
		'Home',
		'На главный экран',
	):
		if d(text=text).exists(timeout=0.2):
			click_exact(d, text, timeout=0.3)


def launch_app(serial: str) -> None:
	adb(serial, 'shell', 'am', 'force-stop', PKG)
	time.sleep(0.35)
	adb(serial, 'shell', 'am', 'start', '-n', ACTIVITY)
	time.sleep(2.0)


def on_home(d: u2.Device, labels: dict[str, str]) -> bool:
	texts = visible_texts(d)
	return (
		labels['app.displayName'] in texts
		or labels['home.learning.continue'] in texts
		or labels['home.learning.start'] in texts
	)


def go_home(d: u2.Device, serial: str, labels: dict[str, str]) -> None:
	collapse_overlays(serial)
	dismiss_app_overlays(d, labels)
	if on_home(d, labels):
		scroll_home_top(d)
		return
	for _ in range(8):
		if on_home(d, labels):
			scroll_home_top(d)
			return
		if d(text=labels['common.home']).exists(timeout=0.25):
			click_exact(d, labels['common.home'], timeout=0.3)
		else:
			d.press('back')
			time.sleep(0.35)
		dismiss_app_overlays(d, labels)
		collapse_overlays(serial)
	launch_app(serial)
	dismiss_app_overlays(d, labels)
	scroll_home_top(d)
	if not on_home(d, labels):
		raise RuntimeError(f'Home not reached: {visible_texts(d)[:18]}')


def open_settings(d: u2.Device, labels: dict[str, str]) -> None:
	scroll_home_top(d)
	if not d(text=labels['home.settings']).exists(timeout=0.5):
		scroll_to(d, labels['home.settings'])
	if not click_exact(d, labels['home.settings']):
		raise RuntimeError(f'Settings missing: {visible_texts(d)[:18]}')


def switch_language(
	d: u2.Device,
	serial: str,
	current: dict[str, str],
	target_locale: str,
	target: dict[str, str],
) -> None:
	"""Use native language names; they stay stable across UI locales."""
	go_home(d, serial, current)
	open_settings(d, current)
	for _ in range(10):
		if d(text=target['nativeName']).exists(timeout=0.35):
			click_exact(d, target['nativeName'])
			break
		d.swipe(0.5, 0.78, 0.5, 0.32, 0.2)
		time.sleep(0.25)
	else:
		raise RuntimeError(
			f'Language {target["nativeName"]} missing: {visible_texts(d)[:18]}',
		)
	time.sleep(0.6)
	d.press('back')
	time.sleep(0.5)
	go_home(d, serial, target)
	texts = visible_texts(d)
	if target['app.displayName'] not in texts:
		raise RuntimeError(
			f'{target_locale} display name missing after switch: {texts[:18]}',
		)
	if target['home.learning.continue'] not in texts and target['home.learning.start'] not in texts:
		raise RuntimeError(f'{target_locale} Home chrome missing: {texts[:18]}')
	if any('Символы + короткие группы' in item for item in texts) and target_locale != 'ru':
		raise RuntimeError(f'{target_locale} Home still shows the Russian Daily mix')


def question_visible(d: u2.Device, labels: dict[str, str]) -> bool:
	prefix = labels['questionPrefix']
	return any(text.startswith(prefix) for text in visible_texts(d))


def advance_to_active_lesson(d: u2.Device, labels: dict[str, str]) -> None:
	"""Skip intro/explanation stages and stop on the active question."""
	for _ in range(10):
		if question_visible(d, labels):
			return
		texts = visible_texts(d)
		if labels['lesson.nextQuestion'] in texts:
			click_exact(d, labels['lesson.nextQuestion'])
			continue
		if labels['common.next'] in texts:
			click_exact(d, labels['common.next'])
			continue
		d.swipe(0.5, 0.78, 0.5, 0.42, 0.18)
		time.sleep(0.25)
	raise RuntimeError(f'Active lesson question missing: {visible_texts(d)[:18]}')


def capture(serial: str, locale: str, slot: str) -> Path:
	collapse_overlays(serial)
	out_dir = RAW_ROOT / locale
	out_dir.mkdir(parents=True, exist_ok=True)
	remote = f'/sdcard/morse-play-{locale}-{slot}.png'
	adb(serial, 'shell', 'screencap', '-p', remote)
	local = out_dir / f'{slot}.png'
	pull = adb(serial, 'pull', remote, str(local))
	adb(serial, 'shell', 'rm', remote)
	if pull.returncode != 0 or not local.is_file():
		raise RuntimeError(f'Failed to pull {locale}/{slot}: {pull.stderr}')
	print(f'RAW {locale}/{slot} -> {local}')
	return local


def assert_no_mixed_home(locale: str, labels: dict[str, str], texts: list[str]) -> None:
	if labels['app.displayName'] not in texts:
		raise RuntimeError(f'{locale} Home missing {labels["app.displayName"]}: {texts[:16]}')
	if locale != 'en' and 'Continue learning' in texts:
		raise RuntimeError(f'{locale} Home still shows English continue label')
	if locale != 'ru' and 'Продолжить обучение' in texts:
		raise RuntimeError(f'{locale} Home still shows Russian continue label')


def capture_locale(
	d: u2.Device,
	serial: str,
	locale: str,
	labels: dict[str, str],
	slots: list[str],
) -> dict:
	wanted = set(slots)
	go_home(d, serial, labels)
	scroll_home_top(d)
	home_texts = visible_texts(d)
	assert_no_mixed_home(locale, labels, home_texts)
	report = {'locale': locale, 'home': home_texts[:16], 'slots': {}}

	if '01-home' in wanted:
		time.sleep(0.45)
		capture(serial, locale, '01-home')
		report['slots']['01-home'] = 'ok'

	if '02-lesson' in wanted:
		scroll_home_top(d)
		opened = click_exact(d, labels['home.learning.continue']) or click_exact(
			d, labels['home.learning.start']
		)
		if not opened:
			raise RuntimeError(f'{locale} lesson entry missing: {visible_texts(d)[:16]}')
		time.sleep(0.7)
		advance_to_active_lesson(d, labels)
		# Keep the question chrome in view; do not answer, so progress stays intact.
		if not question_visible(d, labels):
			raise RuntimeError(f'{locale} lesson is not on an active question')
		capture(serial, locale, '02-lesson')
		report['slots']['02-lesson'] = visible_texts(d)[:12]

	if '03-koch' in wanted:
		go_home(d, serial, labels)
		if not scroll_to(d, labels['nav.koch']):
			raise RuntimeError(f'{locale} Koch entry missing')
		click_exact(d, labels['nav.koch'])
		time.sleep(0.6)
		capture(serial, locale, '03-koch')
		report['slots']['03-koch'] = 'ok'

	if '04-receive' in wanted:
		go_home(d, serial, labels)
		scroll_home_top(d)
		if not scroll_to(d, labels['home.receive']):
			raise RuntimeError(f'{locale} receive entry missing')
		click_exact(d, labels['home.receive'])
		time.sleep(0.55)
		if not scroll_to(d, labels['settings.farnsworth']):
			raise RuntimeError(
				f'{locale} Farnsworth control missing: {visible_texts(d)[:16]}',
			)
		capture(serial, locale, '04-receive')
		report['slots']['04-receive'] = 'ok'

	if '05-transmit' in wanted:
		go_home(d, serial, labels)
		scroll_home_top(d)
		if not scroll_to(d, labels['home.transmit']):
			raise RuntimeError(f'{locale} sending entry missing')
		click_exact(d, labels['home.transmit'])
		time.sleep(0.45)
		if not scroll_to(d, labels['transmit.start']):
			raise RuntimeError(f'{locale} start sending missing')
		click_exact(d, labels['transmit.start'])
		time.sleep(0.7)
		capture(serial, locale, '05-transmit')
		report['slots']['05-transmit'] = 'ok'

	if '06-translator' in wanted:
		go_home(d, serial, labels)
		if not scroll_to(d, labels['home.translator']):
			raise RuntimeError(f'{locale} translator entry missing')
		click_exact(d, labels['home.translator'])
		time.sleep(0.55)
		if d(className='android.widget.EditText').exists(timeout=1.0):
			d(className='android.widget.EditText').set_text('CQ')
			time.sleep(0.35)
			d.press('back')
			time.sleep(0.3)
		capture(serial, locale, '06-translator')
		report['slots']['06-translator'] = 'ok'

	if '07-daily' in wanted:
		go_home(d, serial, labels)
		scroll_home_top(d)
		time.sleep(0.35)
		started = click_nth(d, labels['common.start'], 0)
		if not started:
			raise RuntimeError(f'{locale} daily Start missing: {visible_texts(d)[:16]}')
		time.sleep(1.1)
		capture(serial, locale, '07-daily')
		report['slots']['07-daily'] = visible_texts(d)[:12]

	if '08-progress' in wanted:
		go_home(d, serial, labels)
		if not scroll_to(d, labels['home.stats']):
			raise RuntimeError(f'{locale} statistics entry missing')
		click_exact(d, labels['home.stats'])
		time.sleep(0.65)
		stats = visible_texts(d)
		if labels['stats.emptyTitle'] in stats:
			raise RuntimeError(f'{locale} statistics are empty: {stats[:16]}')
		if not any(re.search(r'\d', item) for item in stats):
			raise RuntimeError(f'{locale} statistics lack progress numbers: {stats[:16]}')
		capture(serial, locale, '08-progress')
		report['slots']['08-progress'] = stats[:14]

	return report


def detect_current_labels(d: u2.Device, catalog: dict[str, dict[str, str]]) -> dict[str, str]:
	texts = set(visible_texts(d))
	for locale in LOCALES:
		labels = catalog[locale]
		if labels['app.displayName'] in texts or labels['home.settings'] in texts:
			return labels
		if labels['nav.settings'] in texts:
			return labels
	return catalog['en']


def main() -> int:
	parser = argparse.ArgumentParser(description=__doc__)
	parser.add_argument('--serial', default='emulator-5554')
	parser.add_argument('--locale', action='append', dest='locales')
	parser.add_argument('--slot', action='append', dest='slots')
	parser.add_argument(
		'--report',
		type=Path,
		default=RAW_ROOT / 'capture-report.json',
	)
	args = parser.parse_args()
	locales = args.locales or LOCALES
	slots = args.slots or SLOTS
	catalog = all_labels()

	collapse_overlays(args.serial)
	d = u2.connect(args.serial)
	d.settings['wait_timeout'] = 8.0
	launch_app(args.serial)
	current = detect_current_labels(d, catalog)
	dismiss_app_overlays(d, current)

	reports = []
	for locale in locales:
		target = catalog[locale]
		print(f'== {locale} ==')
		switch_language(d, args.serial, current, locale, target)
		current = target
		reports.append(capture_locale(d, args.serial, locale, target, slots))

	# Leave the QA app on English for later owner review.
	if current is not catalog['en']:
		switch_language(d, args.serial, current, 'en', catalog['en'])

	args.report.parent.mkdir(parents=True, exist_ok=True)
	args.report.write_text(
		json.dumps({'ok': True, 'locales': reports}, ensure_ascii=False, indent=2) + '\n',
		encoding='utf-8',
	)
	print(f'REPORT {args.report}')
	return 0


if __name__ == '__main__':
	try:
		raise SystemExit(main())
	except Exception as exc:  # noqa: BLE001
		print(f'CAPTURE_FAILED {exc}', file=sys.stderr)
		raise
