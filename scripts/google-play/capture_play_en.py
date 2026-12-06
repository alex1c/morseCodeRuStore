#!/usr/bin/env python3
"""Capture the EN Google Play screenshot pilot on Pixel_10.

QA package only. English chrome is selected inside the app.
Does not change production data, consent policy, or ads architecture.
"""

from __future__ import annotations

import argparse
import subprocess
import time
from pathlib import Path

import uiautomator2 as u2


PKG = 'com.calculatorplatform.morsecodetrainer.qa'
ROOT = Path(__file__).resolve().parents[2]
RAW_DIR = ROOT / 'release-artifacts' / 'google-play' / 'raw' / 'en'


def adb(serial: str, *args: str) -> subprocess.CompletedProcess[str]:
	return subprocess.run(
		['adb', '-s', serial, *args],
		check=False,
		text=True,
		capture_output=True,
	)


def click_text(d: u2.Device, text: str, timeout: float = 3.0) -> bool:
	obj = d(text=text)
	if obj.exists(timeout=timeout):
		try:
			b = obj.info['bounds']
			d.click((b['left'] + b['right']) // 2, (b['top'] + b['bottom']) // 2)
		except Exception:  # noqa: BLE001
			obj.click()
		time.sleep(0.55)
		return True
	if d(textContains=text).exists(timeout=0.4):
		b = d(textContains=text).info['bounds']
		d.click((b['left'] + b['right']) // 2, (b['top'] + b['bottom']) // 2)
		time.sleep(0.55)
		return True
	return False


def dismiss_overlays(d: u2.Device) -> None:
	# First-run Play consent may still be in the device locale before
	# the in-app English switch. Dismiss it without changing consent policy.
	for text in (
		'Continue',
		'Продолжить',
		'Decline optional choices',
		'Отклонить необязательное',
		'Next',
		'Далее',
		'Start the first lesson',
		'Начать первый урок',
		'Got it',
		'OK',
		'Close',
		'Wait',
		'Подождать',
	):
		if d(text=text).exists(timeout=0.25):
			click_text(d, text, timeout=0.4)


def capture(serial: str, slot: str) -> Path:
	RAW_DIR.mkdir(parents=True, exist_ok=True)
	remote = f'/sdcard/morse-play-en-{slot}.png'
	adb(serial, 'shell', 'screencap', '-p', remote)
	local = RAW_DIR / f'{slot}.png'
	pull = adb(serial, 'pull', remote, str(local))
	adb(serial, 'shell', 'rm', remote)
	if pull.returncode != 0 or not local.is_file():
		raise RuntimeError(f'Failed to pull {slot}: {pull.stderr}')
	print(f'RAW {slot} -> {local}')
	return local


def launch_app(serial: str) -> None:
	adb(serial, 'shell', 'am', 'force-stop', PKG)
	time.sleep(0.4)
	adb(
		serial,
		'shell',
		'monkey',
		'-p',
		PKG,
		'-c',
		'android.intent.category.LAUNCHER',
		'1',
	)
	time.sleep(2.2)


def go_home(d: u2.Device, serial: str) -> None:
	launch_app(serial)
	dismiss_overlays(d)
	# Finish a leftover lesson/onboarding path if the previous slot left it open.
	for _ in range(6):
		if (
			d(text='Start learning').exists(timeout=0.4)
			or d(text='Continue learning').exists(timeout=0.3)
			or d(text='Начать обучение').exists(timeout=0.3)
		):
			return
		if d(text='Home').exists(timeout=0.3) or d(text='На главный экран').exists(timeout=0.3):
			click_text(
				d,
				'Home' if d(text='Home').exists(timeout=0.2) else 'На главный экран',
				timeout=0.4,
			)
		else:
			d.press('back')
			time.sleep(0.4)
		dismiss_overlays(d)


def ensure_english(d: u2.Device) -> None:
	if d(text='Settings').exists(timeout=1.0):
		click_text(d, 'Settings')
	elif d(text='Настройки').exists(timeout=0.5):
		click_text(d, 'Настройки')
	elif d(description='Settings').exists(timeout=0.5):
		d(description='Settings').click()
		time.sleep(0.5)
	else:
		# Settings is a secondary Home link and may be below the fold.
		scroll_to(d, 'Settings') or scroll_to(d, 'Настройки')
		if not (click_text(d, 'Settings') or click_text(d, 'Настройки')):
			return
	for _ in range(8):
		if d(text='English').exists(timeout=0.4):
			click_text(d, 'English', timeout=0.6)
			break
		d.swipe(0.5, 0.78, 0.5, 0.32, 0.2)
		time.sleep(0.3)
	d.press('back')
	time.sleep(0.5)


def complete_onboarding(d: u2.Device) -> None:
	dismiss_overlays(d)
	if (
		d(text='Learn to copy Morse code by ear').exists(timeout=1.5)
		or d(text='Научитесь понимать Морзе на слух').exists(timeout=0.6)
	):
		# Home skip is available on the welcome step.
		if not (click_text(d, 'Home') or click_text(d, 'На главный экран')):
			click_text(d, 'Next') or click_text(d, 'Далее')
			click_text(d, 'International Morse code') or click_text(
				d, 'Международная азбука Морзе'
			)
			click_text(d, 'Next') or click_text(d, 'Далее')
			click_text(d, 'Home') or click_text(d, 'На главный экран')
		time.sleep(0.8)
	dismiss_overlays(d)


def scroll_to(d: u2.Device, text: str, swipes: int = 6) -> bool:
	if d(text=text).exists(timeout=0.6) or d(textContains=text).exists(timeout=0.3):
		return True
	for _ in range(swipes):
		d.swipe(0.5, 0.78, 0.5, 0.32, 0.2)
		time.sleep(0.35)
		if d(text=text).exists(timeout=0.4) or d(textContains=text).exists(timeout=0.3):
			return True
	return False


def scroll_home_top(d: u2.Device) -> None:
	"""Return Home to the first-run fold so primary cards are tappable."""
	for _ in range(4):
		d.swipe(0.5, 0.28, 0.5, 0.82, 0.2)
		time.sleep(0.25)


def click_nth(d: u2.Device, text: str, index: int = 0, timeout: float = 2.0) -> bool:
	obj = d(text=text)
	if not obj.exists(timeout=timeout):
		return False
	try:
		target = obj[index]
		b = target.info['bounds']
		d.click((b['left'] + b['right']) // 2, (b['top'] + b['bottom']) // 2)
	except Exception:  # noqa: BLE001
		return click_text(d, text, timeout=0.4)
	time.sleep(0.55)
	return True


def capture_slots(serial: str, slots: list[str] | None = None) -> None:
	wanted = set(slots or [
		'01-home',
		'02-lesson',
		'03-koch',
		'04-receive',
		'05-transmit',
		'06-translator',
		'07-daily',
		'08-progress',
	])
	d = u2.connect(serial)
	d.settings['wait_timeout'] = 8.0
	launch_app(serial)
	dismiss_overlays(d)
	complete_onboarding(d)
	go_home(d, serial)
	ensure_english(d)
	go_home(d, serial)
	scroll_home_top(d)

	# 01 Home
	if '01-home' in wanted:
		time.sleep(0.6)
		capture(serial, '01-home')

	# 02 Lesson
	if '02-lesson' in wanted:
		scroll_home_top(d)
		if not click_text(d, 'Start learning'):
			click_text(d, 'Continue learning')
		time.sleep(0.8)
		capture(serial, '02-lesson')

	# 03 Koch
	if '03-koch' in wanted:
		go_home(d, serial)
		scroll_to(d, 'Koch method')
		click_text(d, 'Koch method')
		time.sleep(0.7)
		capture(serial, '03-koch')

	# 04 Receive + Farnsworth
	if '04-receive' in wanted:
		go_home(d, serial)
		scroll_home_top(d)
		scroll_to(d, 'Copy by ear')
		click_text(d, 'Copy by ear')
		time.sleep(0.6)
		scroll_to(d, 'Spacing (Farnsworth)')
		time.sleep(0.4)
		capture(serial, '04-receive')

	# 05 Transmit session
	if '05-transmit' in wanted:
		go_home(d, serial)
		scroll_home_top(d)
		scroll_to(d, 'Sending')
		click_text(d, 'Sending')
		time.sleep(0.5)
		scroll_to(d, 'Start sending')
		click_text(d, 'Start sending')
		time.sleep(0.8)
		capture(serial, '05-transmit')

	# 06 Translator
	if '06-translator' in wanted:
		go_home(d, serial)
		scroll_to(d, 'Translator')
		click_text(d, 'Translator')
		time.sleep(0.6)
		if d(className='android.widget.EditText').exists(timeout=1.0):
			d(className='android.widget.EditText').set_text('CQ')
			time.sleep(0.4)
			d.press('back')  # hide keyboard if it opened
			time.sleep(0.3)
		capture(serial, '06-translator')

	# 07 Daily session
	if '07-daily' in wanted:
		go_home(d, serial)
		scroll_home_top(d)
		time.sleep(0.4)
		# Daily Start sits under the DAILY PRACTICE card on the first Home fold.
		started = click_nth(d, 'Start', 0)
		if not started:
			d.click(540, 1240)
		time.sleep(1.2)
		if not (
			d(text='What did you hear?').exists(timeout=1.5)
			or d(text='Practice').exists(timeout=0.6)
		):
			d.click(540, 1240)
			time.sleep(1.2)
		capture(serial, '07-daily')

	# 08 Progress
	if '08-progress' in wanted:
		go_home(d, serial)
		scroll_to(d, 'Statistics')
		click_text(d, 'Statistics')
		time.sleep(0.7)
		capture(serial, '08-progress')


def main() -> int:
	parser = argparse.ArgumentParser(description=__doc__)
	parser.add_argument('--serial', default='emulator-5554')
	parser.add_argument('--slot', action='append', dest='slots')
	args = parser.parse_args()
	capture_slots(args.serial, args.slots)
	return 0


if __name__ == '__main__':
	raise SystemExit(main())
