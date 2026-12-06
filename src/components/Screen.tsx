/**
 * Safe-area screen shell with themed background.
 * Optional `footer` renders outside the ScrollView so sticky banners stay
 * pinned instead of scrolling off-screen (Phase R1).
 */

import type { ReactNode } from 'react'
import {
	Platform,
	ScrollView,
	StyleSheet,
	View,
	type StyleProp,
	type ViewStyle,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { spacing, useTheme } from '@/src/theme'
import { useOptionalI18n } from '@/src/i18n'

type ScreenProps = {
	children: ReactNode
	/**
	 * Pinned below scrollable content (full-bleed). Use for sticky banners.
	 */
	footer?: ReactNode
	scroll?: boolean
	/** When false, skip extra bottom inset (footer owns safe area). */
	includeBottomSafeArea?: boolean
	style?: StyleProp<ViewStyle>
	contentStyle?: StyleProp<ViewStyle>
}

export function Screen ({
	children,
	footer,
	scroll = true,
	includeBottomSafeArea = true,
	style,
	contentStyle,
}: ScreenProps) {
	const { t, locale, preference, setLocalePreference, nativeName } = useOptionalI18n()
	const insets = useSafeAreaInsets()
	const { colors } = useTheme()
	// Android edge-to-edge can report a zero inset while the system bar still
	// covers content — keep a buffer for scroll content without a footer.
	const bottomSafeBuffer = Platform.OS === 'android' ? spacing.xl : 0
	const padding = {
		paddingTop: insets.top + spacing.md,
		paddingBottom:
			footer || !includeBottomSafeArea
				? spacing.md
				: Math.max(insets.bottom, bottomSafeBuffer) + spacing.lg,
		paddingHorizontal: spacing.lg,
	}

	const body = scroll ? (
		<ScrollView
			style={styles.flex}
			contentContainerStyle={[padding, contentStyle]}
			keyboardShouldPersistTaps="handled"
		>
			{children}
		</ScrollView>
	) : (
		<View style={[styles.flex, padding, contentStyle]}>{children}</View>
	)

	if (!footer) {
		return (
			<View
				style={[
					styles.flex,
					{ backgroundColor: colors.background },
					style,
				]}
			>
				{body}
			</View>
		)
	}

	return (
		<View
			style={[
				styles.flex,
				{ backgroundColor: colors.background },
				style,
			]}
		>
			<View style={styles.flex}>{body}</View>
			<View style={styles.footer}>{footer}</View>
		</View>
	)
}

const styles = StyleSheet.create({
	flex: {
		flex: 1,
	},
	footer: {
		width: '100%',
	},
})
