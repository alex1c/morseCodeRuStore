/**
 * Koch screen navigation: displayed speed must match session playback WPM.
 */

import React from 'react'
import { Text } from 'react-native'

import { KochScreen } from '@/src/screens/KochScreen'
import { DEFAULT_RECEIVE_SETTINGS } from '@/src/features/receive'
import { catalogs } from '@/src/i18n'
import * as storage from '@/src/storage'

// react-test-renderer is bundled by jest-expo; no dependency update required.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const renderer = require('react-test-renderer') as {
	create: (node: React.ReactElement) => Tree
	act: (callback: () => unknown) => Promise<void>
}

type TestNode = { type: unknown; props: Record<string, any>; children?: TestNode[] }
type Tree = {
	root: {
		findAll: (predicate: (node: TestNode) => boolean) => TestNode[]
		findAllByType: (type: unknown) => TestNode[]
	}
	unmount: () => void
}

const act = renderer.act

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }))
jest.mock('@/src/components/Screen', () => ({
	Screen: ({ children }: { children: React.ReactNode }) => children,
}))
jest.mock('@/src/components/ui', () => ({
	SurfaceCard: ({ children }: { children: React.ReactNode }) => children,
	AppButton: (props: object) =>
		jest.requireActual('react').createElement('Button', props),
}))
jest.mock('@/src/ads', () => ({ BannerAdSlot: () => null }))
jest.mock('@/src/features/bootstrap/AppBootstrap', () => ({
	useAppBootstrap: () => ({ preferences: { selectedAlphabet: 'LATIN' } }),
}))
jest.mock('@/src/theme', () => ({
	...jest.requireActual('@/src/theme'),
	useTheme: () => ({ colors: {} }),
}))
jest.mock('@/src/i18n', () => {
	const actual = jest.requireActual('@/src/i18n')
	return {
		...actual,
		useOptionalI18n: () => ({
			preference: 'en',
			locale: 'en',
			t: actual.createTranslator('en'),
			setLocalePreference: async () => undefined,
			nativeName: (pref: string) =>
				pref === 'system' ? 'System' : actual.LOCALE_NATIVE_NAMES[pref],
			reloadPreferences: async () => undefined,
		}),
	}
})
jest.mock('@react-navigation/native', () => ({
	useFocusEffect: (callback: () => void | (() => void)) =>
		jest.requireActual('react').useEffect(callback, [callback]),
}))
jest.mock('@/src/storage', () => ({
	...jest.requireActual('@/src/storage'),
	getReceiveSettings: jest.fn(),
	getKochProgress: jest.fn(),
	saveReceiveSettings: jest.fn(async () => {}),
}))

const flush = async () => {
	for (let i = 0; i < 30; i++) {
		await Promise.resolve()
	}
}

const collectText = (nodes: TestNode[]): string[] => {
	const out: string[] = []
	const walk = (node: TestNode) => {
		if (typeof node.props?.children === 'string') {
			out.push(node.props.children)
		} else if (Array.isArray(node.props?.children)) {
			for (const child of node.props.children) {
				if (typeof child === 'string' || typeof child === 'number') {
					out.push(String(child))
				}
			}
		}
	}
	for (const node of nodes) {
		walk(node)
	}
	return out
}

describe('Koch screen navigation', () => {
	let tree: Tree

	afterEach(async () => {
		if (tree) {
			await act(async () => tree.unmount())
		}
		jest.clearAllMocks()
	})

	test('shows selectable WPM and starts playback with the same value', async () => {
		jest.mocked(storage.getReceiveSettings).mockResolvedValue({
			...DEFAULT_RECEIVE_SETTINGS,
			alphabet: 'LATIN',
			characterWpm: 5,
			farnsworthMultiplier: 3,
		})
		jest.mocked(storage.getKochProgress).mockResolvedValue({
			RU: { unlockedCount: 2 },
			LATIN: { unlockedCount: 2 },
		})

		const navigate = jest.fn()
		const nav = {
			navigate,
			setOptions: jest.fn(),
			addListener: jest.fn(() => () => {}),
			goBack: jest.fn(),
			canGoBack: () => true,
		}

		await act(async () => {
			tree = renderer.create(
				React.createElement(KochScreen, {
					navigation: nav,
					route: { key: 'Koch', name: 'Koch', params: undefined },
				} as never),
			)
			await flush()
		})

		const startLabel = catalogs.en['koch.start']
		const speedLabel = catalogs.en['settings.effectiveWpm'].replace(
			'{wpm}',
			'5',
		)
		const texts = collectText(tree.root.findAllByType(Text))
		expect(texts.some((value) => value.includes(speedLabel))).toBe(true)
		expect(texts.some((value) => value.includes('2.84'))).toBe(false)

		const startButton = tree.root.findAll(
			(node) =>
				(node.type as unknown) === 'Button' &&
				node.props.label === startLabel,
		)[0]
		expect(startButton).toBeTruthy()

		await act(async () => {
			startButton.props.onPress()
			await flush()
		})

		expect(navigate).toHaveBeenCalledTimes(1)
		const [routeName, params] = navigate.mock.calls[0]
		expect(routeName).toBe('ReceiveSession')
		expect(params.settings.characterWpm).toBe(5)
		expect(params.settings.farnsworthMultiplier).toBe(3)
		expect(params.settings.effectiveWpm).toBe(5)
		expect(params.koch).toEqual({ alphabet: 'LATIN' })
	})
})
