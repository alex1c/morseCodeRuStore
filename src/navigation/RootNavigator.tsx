/**
 * Root stack navigator — real routes with Phase 1 placeholder screens.
 */

import { NavigationContainer, DarkTheme, DefaultTheme } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'

import { CourseScreen } from '@/src/screens/CourseScreen'
import { DailyResultScreen } from '@/src/screens/DailyResultScreen'
import { ErrorsScreen } from '@/src/screens/ErrorsScreen'
import { HomeScreen } from '@/src/screens/HomeScreen'
import { KochScreen } from '@/src/screens/KochScreen'
import { LearningScreen } from '@/src/screens/LearningScreen'
import { LessonScreen } from '@/src/screens/LessonScreen'
import { LessonResultScreen } from '@/src/screens/LessonResultScreen'
import { OnboardingScreen } from '@/src/screens/OnboardingScreen'
import { QuickPracticeScreen } from '@/src/screens/QuickPracticeScreen'
import { ReceiveScreen } from '@/src/screens/ReceiveScreen'
import { ReceiveSessionScreen } from '@/src/screens/ReceiveSessionScreen'
import { ReceiveResultScreen } from '@/src/screens/ReceiveResultScreen'
import { ReferenceScreen } from '@/src/screens/ReferenceScreen'
import { SettingsScreen } from '@/src/screens/SettingsScreen'
import { StatsScreen } from '@/src/screens/StatsScreen'
import { SymbolDetailScreen } from '@/src/screens/SymbolDetailScreen'
import { TranslatorScreen } from '@/src/screens/TranslatorScreen'
import { TransmitScreen } from '@/src/screens/TransmitScreen'
import { TransmitSessionScreen } from '@/src/screens/TransmitSessionScreen'
import { TransmitResultScreen } from '@/src/screens/TransmitResultScreen'
import { useTheme } from '@/src/theme'
import { useOptionalI18n } from '@/src/i18n'
import type { RootStackParamList } from './types'

const Stack = createNativeStackNavigator<RootStackParamList>()

type RootNavigatorProps = {
	/** When false, show onboarding as the initial route. */
	onboardingCompleted: boolean
}

export function RootNavigator ({
	onboardingCompleted,
}: RootNavigatorProps) {
	const { t, locale, preference, setLocalePreference, nativeName } = useOptionalI18n()
	const { colors, scheme } = useTheme()

	const navTheme = {
		...(scheme === 'dark' ? DarkTheme : DefaultTheme),
		colors: {
			...(scheme === 'dark' ? DarkTheme.colors : DefaultTheme.colors),
			background: colors.background,
			card: colors.surface,
			text: colors.textPrimary,
			border: colors.border,
			primary: colors.primary,
		},
	}

	return (
		<NavigationContainer theme={navTheme}>
			<Stack.Navigator
				initialRouteName={onboardingCompleted ? 'Home' : 'Onboarding'}
				screenOptions={{
					headerStyle: { backgroundColor: colors.surface },
					headerTintColor: colors.primary,
					headerTitleStyle: { color: colors.textPrimary },
					contentStyle: { backgroundColor: colors.background },
				}}
			>
				<Stack.Screen
					name="Onboarding"
					component={OnboardingScreen}
					options={{ headerShown: false }}
				/>
				<Stack.Screen
					name="Home"
					component={HomeScreen}
					options={{ headerShown: false }}
				/>
				<Stack.Screen
					name="Lesson"
					component={LessonScreen}
					options={{ title: t('nav.lesson') }}
				/>
				<Stack.Screen
					name="LessonResult"
					component={LessonResultScreen}
					options={{ title: t('nav.lessonResult') }}
				/>
				<Stack.Screen
					name="Receive"
					component={ReceiveScreen}
					options={{ title: t('nav.receive') }}
				/>
				<Stack.Screen
					name="Koch"
					component={KochScreen}
					options={{ title: t('nav.koch') }}
				/>
				<Stack.Screen
					name="ReceiveSession"
					component={ReceiveSessionScreen}
					options={{ title: t('nav.training') }}
				/>
				<Stack.Screen
					name="ReceiveResult"
					component={ReceiveResultScreen}
					options={{ title: t('nav.result') }}
				/>
				<Stack.Screen
					name="DailyResult"
					component={DailyResultScreen}
					options={{ title: t('nav.daily') }}
				/>
				<Stack.Screen
					name="Transmit"
					component={TransmitScreen}
					options={{ title: t('nav.transmit') }}
				/>
				<Stack.Screen
					name="TransmitSession"
					component={TransmitSessionScreen}
					options={{ title: t('nav.key') }}
				/>
				<Stack.Screen
					name="TransmitResult"
					component={TransmitResultScreen}
					options={{ title: t('nav.result') }}
				/>
				<Stack.Screen
					name="Errors"
					component={ErrorsScreen}
					options={{ title: t('nav.errors') }}
				/>
				<Stack.Screen
					name="SymbolDetail"
					component={SymbolDetailScreen}
					options={{ title: t('nav.symbol') }}
				/>
				<Stack.Screen
					name="QuickPractice"
					component={QuickPracticeScreen}
					options={{ title: t('nav.quick') }}
				/>
				<Stack.Screen
					name="Course"
					component={CourseScreen}
					options={{ title: t('nav.course') }}
				/>
				<Stack.Screen
					name="Stats"
					component={StatsScreen}
					options={{ title: t('nav.stats') }}
				/>
				<Stack.Screen
					name="Translator"
					component={TranslatorScreen}
					options={{ title: t('nav.translator') }}
				/>
				<Stack.Screen
					name="Reference"
					component={ReferenceScreen}
					options={{ title: t('nav.reference') }}
				/>
				<Stack.Screen
					name="Learning"
					component={LearningScreen}
					options={{ title: t('nav.learning') }}
				/>
				<Stack.Screen
					name="Settings"
					component={SettingsScreen}
					options={{ title: t('nav.settings') }}
				/>
			</Stack.Navigator>
		</NavigationContainer>
	)
}
