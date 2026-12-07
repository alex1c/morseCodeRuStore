#!/usr/bin/env python3
"""Create realistic QA progress through the existing lesson UI.

Does not write seed data into production storage. Completes the first
lesson on the QA package, then checks that a language switch keeps progress.
"""

from __future__ import annotations

import argparse
import time

import uiautomator2 as u2

from capture_play_en import (
	adb,
	click_text,
	complete_onboarding,
	dismiss_overlays,
	ensure_english,
	go_home,
	launch_app,
	scroll_home_top,
	scroll_to,
)


def collapse_shade(serial: str) -> None:
	adb(serial, 'shell', 'cmd', 'statusbar', 'collapse')
	# Demo banner taps can open YouTube; leave that overlay immediately.
	focus = adb(serial, 'shell', 'dumpsys', 'window').stdout
	if 'com.google.android.youtube' in focus or 'NotificationShade' in focus:
		if 'com.google.android.youtube' in focus:
			adb(serial, 'shell', 'am', 'force-stop', 'com.google.android.youtube')
		adb(serial, 'shell', 'cmd', 'statusbar', 'collapse')
		adb(
			serial,
			'shell',
			'am',
			'start',
			'-n',
			'com.calculatorplatform.morsecodetrainer.qa/com.calculatorplatform.morsecodetrainer.MainActivity',
		)
		time.sleep(1.0)


def visible_texts(d: u2.Device) -> list[str]:
	xml = d.dump_hierarchy()
	texts: list[str] = []
	for chunk in xml.split('text="')[1:]:
		value = chunk.split('"', 1)[0]
		if value:
			texts.append(value)
	return texts


def tap_any(d: u2.Device, labels: tuple[str, ...]) -> bool:
	for label in labels:
		if click_text(d, label, timeout=0.25):
			return True
	return False


# Deterministic latin-lesson-1 answers from generateLessonSession().
LATIN_LESSON_1_ANSWERS = ['T', 'T', 'E', 'T', 'A', 'T', 'T', 'E']


def click_exact(d: u2.Device, text: str, timeout: float = 0.8) -> bool:
	obj = d(text=text)
	if not obj.exists(timeout=timeout):
		return False
	b = obj.info['bounds']
	d.click((b['left'] + b['right']) // 2, (b['top'] + b['bottom']) // 2)
	time.sleep(0.4)
	return True


def current_question(d: u2.Device) -> int | None:
	for text in visible_texts(d):
		if text.startswith('Question ') and ' / ' in text:
			return int(text.split()[1])
	return None


def finish_first_lesson(d: u2.Device, serial: str) -> None:
	"""Complete lesson 1 through the real lesson UI in one sitting."""
	collapse_shade(serial)
	scroll_home_top(d)
	if not (
		click_exact(d, 'Start learning')
		or click_exact(d, 'Continue learning')
	):
		raise RuntimeError(
			f'Could not open the first lesson from Home: {visible_texts(d)[:20]}',
		)
	time.sleep(0.8)
	click_exact(d, 'Back to the first letters')
	for _ in range(4):
		if current_question(d) is not None:
			break
		click_exact(d, 'Next')
	while True:
		texts = visible_texts(d)
		joined = ' | '.join(texts)
		if any(
			marker in joined
			for marker in ('Lesson complete', 'First step done!', 'Good start')
		):
			break
		question = current_question(d)
		if question is None:
			if not click_exact(d, 'Next question'):
				raise RuntimeError(f'Lesson question missing: {texts[:12]}')
			continue
		if d(text='Next question').exists(timeout=0.25):
			click_exact(d, 'Next question')
			continue
		answer = LATIN_LESSON_1_ANSWERS[question - 1]
		click_exact(d, '▶ Play signal')
		time.sleep(0.7)
		if not click_exact(d, answer, timeout=1.2):
			raise RuntimeError(f'Answer {answer} missing: {visible_texts(d)[:12]}')
		if not d(text='Next question').exists(timeout=0.3):
			d.swipe(0.5, 0.78, 0.5, 0.38, 0.2)
			time.sleep(0.25)
		if not click_exact(d, 'Next question'):
			raise RuntimeError(f'Next question missing after {question}')
	click_exact(d, 'Home')
	time.sleep(0.6)


def open_settings(d: u2.Device, settings_label: str) -> None:
	scroll_home_top(d)
	if not d(text=settings_label).exists(timeout=0.6):
		scroll_to(d, settings_label)
	click_text(d, settings_label)


def choose_language(d: u2.Device, native_name: str) -> None:
	for _ in range(8):
		if d(text=native_name).exists(timeout=0.4):
			click_text(d, native_name)
			break
		d.swipe(0.5, 0.78, 0.5, 0.32, 0.2)
		time.sleep(0.25)
	d.press('back')
	time.sleep(0.6)


def verify_language_switch_keeps_progress(d: u2.Device, serial: str) -> None:
	"""Switch to German, confirm progress, then return to English."""
	collapse_shade(serial)
	go_home(d, serial)
	scroll_home_top(d)
	before = visible_texts(d)
	if 'Continue learning' not in before and 'Lernen fortsetzen' not in before:
		raise RuntimeError(f'Progress missing before language switch: {before[:20]}')

	# Switch to English first so Settings labels stay predictable.
	if 'Settings' not in before:
		open_settings(d, 'Einstellungen')
		choose_language(d, 'English')
		go_home(d, serial)
		scroll_home_top(d)

	open_settings(d, 'Settings')
	choose_language(d, 'Deutsch')
	scroll_home_top(d)
	german = visible_texts(d)
	if 'Lernen fortsetzen' not in german or 'Morse-Trainer' not in german:
		raise RuntimeError(f'German UI or progress missing after switch: {german[:20]}')
	if any('Символы + короткие группы' in item for item in german):
		raise RuntimeError('German Home still shows the Russian Daily mix')

	open_settings(d, 'Einstellungen')
	choose_language(d, 'English')
	scroll_home_top(d)
	after = visible_texts(d)
	if 'Continue learning' not in after or 'Morse Trainer' not in after:
		raise RuntimeError(f'Progress lost after returning to English: {after[:20]}')
	if any(item.startswith('Characters learned: 0') for item in after):
		raise RuntimeError(f'Lesson progress missing after language switch: {after[:20]}')
	if any('Символы + короткие группы' in item for item in after):
		raise RuntimeError('Daily mix still shows the Russian source string')
	if not any('Characters + short groups' in item for item in after):
		raise RuntimeError(f'English Daily mix missing after switch: {after[:20]}')
	print('LANG_SWITCH_OK')
	for item in after[:18]:
		print(item)


def main() -> int:
	parser = argparse.ArgumentParser(description=__doc__)
	parser.add_argument('--serial', default='emulator-5554')
	args = parser.parse_args()
	d = u2.connect(args.serial)
	d.settings['wait_timeout'] = 8.0
	collapse_shade(args.serial)
	launch_app(args.serial)
	dismiss_overlays(d)
	complete_onboarding(d)
	go_home(d, args.serial)
	ensure_english(d)
	go_home(d, args.serial)
	finish_first_lesson(d, args.serial)
	go_home(d, args.serial)
	verify_language_switch_keeps_progress(d, args.serial)
	return 0


if __name__ == '__main__':
	raise SystemExit(main())
