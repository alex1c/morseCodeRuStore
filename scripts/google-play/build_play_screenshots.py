#!/usr/bin/env python3
"""Build the full Google Play screenshot pack from existing raw captures.

Compose uses the approved navy/gold template. This script does not recapture
unless --capture is passed, and it never regenerates the icon or feature graphic.
"""

from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
SCRIPTS = Path(__file__).resolve().parent
LOCALES = ['en', 'ru', 'de', 'es', 'fr', 'pt-BR', 'it', 'pl', 'tr', 'id']


def run(args: list[str]) -> None:
	print('+', ' '.join(args))
	completed = subprocess.run(args, cwd=ROOT, check=False)
	if completed.returncode != 0:
		raise SystemExit(completed.returncode)


def main() -> int:
	parser = argparse.ArgumentParser(description=__doc__)
	parser.add_argument('--serial', default='emulator-5554')
	parser.add_argument('--capture', action='store_true')
	parser.add_argument('--locale', action='append', dest='locales')
	parser.add_argument('--slot', action='append', dest='slots')
	args = parser.parse_args()
	locales = args.locales or LOCALES

	if args.capture:
		cmd = [sys.executable, str(SCRIPTS / 'capture_play_locales.py'), '--serial', args.serial]
		for locale in locales:
			cmd.extend(['--locale', locale])
		for slot in args.slots or []:
			cmd.extend(['--slot', slot])
		run(cmd)

	compose = [
		sys.executable,
		str(SCRIPTS / 'compose_play_screenshots.py'),
		'--raw-root',
		str(ROOT / 'release-artifacts' / 'google-play' / 'raw'),
		'--out-root',
		str(ROOT / 'release-artifacts' / 'google-play' / 'screenshots'),
	]
	for locale in locales:
		compose.extend(['--locale', locale])
	for slot in args.slots or []:
		compose.extend(['--slot', slot])
	run(compose)
	run([sys.executable, str(SCRIPTS / 'compose_play_screenshots.py'), '--measure-captions'])

	sheets = [
		sys.executable,
		str(SCRIPTS / 'contact_sheets.py'),
		'--shot-root',
		str(ROOT / 'release-artifacts' / 'google-play' / 'screenshots'),
		'--out-root',
		str(ROOT / 'release-artifacts' / 'google-play' / 'contact-sheets'),
	]
	for locale in locales:
		sheets.extend(['--locale', locale])
	run(sheets)
	run([
		sys.executable,
		str(SCRIPTS / 'validate_play_assets.py'),
		'--root',
		str(ROOT / 'release-artifacts' / 'google-play'),
	])
	return 0


if __name__ == '__main__':
	raise SystemExit(main())
