import { useCallback, useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useFocusEffect } from '@react-navigation/native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

import { Screen } from '@/src/components/Screen'
import { AppButton, SurfaceCard } from '@/src/components/ui'
import { COURSES, getSymbolById, type CourseId } from '@/src/domain'
import { BannerAdSlot } from '@/src/ads'
import {
	chooseCurrentCourse,
	ensureCourseDefaults,
} from '@/src/features/learning/progress'
import type { RootStackParamList } from '@/src/navigation/types'
import { getLearningProgress, saveLearningProgress } from '@/src/storage'
import { spacing, typography, useTheme } from '@/src/theme'
import {
	localizedLessonGroup,
	localizedLessonTitle,
	useOptionalI18n,
} from '@/src/i18n'
import { useAppBootstrap } from '@/src/features/bootstrap/AppBootstrap'

type Props = NativeStackScreenProps<RootStackParamList, 'Course'>

export function CourseScreen ({ navigation }: Props) {
	const { t, locale, preference, setLocalePreference, nativeName } = useOptionalI18n()
	const { colors } = useTheme()
	const { preferences } = useAppBootstrap()
	const [courseId, setCourseId] = useState<CourseId>('ru-main')
	const [unlocked, setUnlocked] = useState<string[]>([])
	const [completed, setCompleted] = useState<string[]>([])
	const [bestScore, setBestScore] = useState<Record<string, number>>({})

	useFocusEffect(
		useCallback(() => {
			let active = true
			void (async () => {
				const progress = await ensureCourseDefaults(preferences.selectedAlphabet)
				if (!active) {
					return
				}
				setCourseId(progress.currentCourseId as CourseId)
				setUnlocked(progress.unlockedLessonIds)
				setCompleted(progress.completedLessonIds)
				setBestScore(progress.bestLessonScorePercentById)
			})()
			return () => {
				active = false
			}
		}, [preferences.selectedAlphabet]),
	)

	const currentCourse = useMemo(
		() => COURSES.find((course) => course.id === courseId) ?? COURSES[0],
		[courseId],
	)

	return (
		<Screen footer={<BannerAdSlot placement="course" />} includeBottomSafeArea={false}>
			<Text style={[styles.title, { color: colors.textPrimary }]}>
				{t('course.pageTitle')}
			</Text>
			<Text style={[styles.subtitle, { color: colors.textSecondary }]}>
				{t('course.pageSubtitle')}
			</Text>
			<View style={styles.switcher}>
				<AppButton
					label={t('alphabet.russian')}
					variant={courseId === 'ru-main' ? 'primary' : 'secondary'}
					onPress={() => {
						void chooseCurrentCourse('ru-main')
						setCourseId('ru-main')
					}}
					style={styles.switchButton}
				/>
				<AppButton
					label={t('settings.alphabet.latin')}
					variant={courseId === 'latin-main' ? 'primary' : 'secondary'}
					onPress={() => {
						void chooseCurrentCourse('latin-main')
						setCourseId('latin-main')
					}}
					style={styles.switchButton}
				/>
			</View>
			<AppButton
				label={t('course.visual')}
				variant="secondary"
				onPress={() => navigation.navigate('Reference')}
			/>

			<View style={styles.list}>
				{currentCourse.lessons.map((lesson) => {
					const isDone = completed.includes(lesson.id)
					const isUnlocked = unlocked.includes(lesson.id) || isDone
					const status = isDone
						? t('course.done')
						: isUnlocked
							? t('course.available')
							: t('course.locked')
					const newChars = lesson.newSymbolIds
						.map((id) => getSymbolById(id)?.character ?? '?')
						.join(' ')
					return (
						<SurfaceCard key={lesson.id} style={styles.lessonCard}>
							<Text style={[styles.lessonTitle, { color: colors.textPrimary }]}>
								{localizedLessonTitle(lesson, locale)}
							</Text>
							<Text style={[styles.meta, { color: colors.textSecondary }]}>
								{t('course.section', { group: localizedLessonGroup(lesson.group, locale) })}
							</Text>
							<Text style={[styles.meta, { color: colors.textSecondary }]}>
								{t('course.newSymbols', { symbols: newChars })}
							</Text>
							<Text style={[styles.meta, { color: colors.textSecondary }]}>
								{t('course.status', { status })}
							</Text>
							{bestScore[lesson.id] != null ? (
								<Text style={[styles.meta, { color: colors.textSecondary }]}>
									{t('course.best', { score: bestScore[lesson.id] })}
								</Text>
							) : null}
							<AppButton
								label={isDone ? t('course.again') : t('course.open')}
								disabled={!isUnlocked}
								onPress={async () => {
									const progress = await getLearningProgress()
									const next = {
										...progress,
										currentCourseId: currentCourse.id,
										currentLessonId: lesson.id,
									}
									await chooseCurrentCourse(currentCourse.id)
									await saveLearningProgress(next)
									navigation.navigate('Lesson')
								}}
							/>
						</SurfaceCard>
					)
				})}
			</View>
		</Screen>
	)
}

const styles = StyleSheet.create({
	title: {
		...typography.title,
		marginBottom: spacing.xs,
	},
	subtitle: {
		...typography.body,
		marginBottom: spacing.md,
	},
	switcher: {
		flexDirection: 'row',
		gap: spacing.sm,
		marginBottom: spacing.md,
	},
	switchButton: {
		flex: 1,
	},
	list: {
		marginTop: spacing.md,
		gap: spacing.md,
	},
	lessonCard: {
		gap: spacing.xs,
	},
	lessonTitle: {
		...typography.subtitle,
	},
	meta: {
		...typography.caption,
	},
})
