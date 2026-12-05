/**
 * Hidden CameraView host that registers a TorchDriver with the output layer.
 * Mount once near app root — no visible camera preview.
 *
 * Driver registration is stable across permission changes so a mid-prepare
 * permission grant cannot unregister the active driver / unmount CameraView
 * out from under the in-flight flashlight operation.
 */

import { useEffect, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { CameraView, useCameraPermissions } from 'expo-camera'

import {
	registerTorchDriver,
	type TorchDriver,
	type TorchPermissionStatus,
} from './torchDriver'

function mapPermission (
	granted: boolean | undefined,
	canAskAgain: boolean | undefined,
): TorchPermissionStatus {
	if (granted) {
		return 'granted'
	}
	if (canAskAgain === false) {
		return 'blocked'
	}
	if (granted === false) {
		return 'denied'
	}
	return 'unknown'
}

/**
 * Keep a 1×1 off-screen camera so torch can be toggled without preview UX.
 */
export function TorchHost () {
	const [permission, requestPermission] = useCameraPermissions()
	const [sessionActive, setSessionActive] = useState(false)
	const [torchOn, setTorchOn] = useState(false)
	const [cameraReady, setCameraReady] = useState(false)
	const [sessionKey, setSessionKey] = useState(0)
	const readyWaiters = useRef<{ ready: () => void; cancel: () => void }[]>([])
	const prepareGeneration = useRef(0)
	/** Latest permission snapshot — avoids re-registering the driver on grant. */
	const permissionRef = useRef(permission)
	const requestPermissionRef = useRef(requestPermission)

	// Keep refs current in an effect — lint forbids writing refs during render.
	useEffect(() => {
		permissionRef.current = permission
		requestPermissionRef.current = requestPermission
	}, [permission, requestPermission])

	useEffect(() => {
		const pendingWaiters = readyWaiters.current
		const driver: TorchDriver = {
			async getPermissionStatus () {
				return mapPermission(
					permissionRef.current?.granted,
					permissionRef.current?.canAskAgain,
				)
			},
			async prepare (signal) {
				const gen = ++prepareGeneration.current
				const cancelled = () => signal?.aborted || prepareGeneration.current !== gen
				let status = mapPermission(
					permissionRef.current?.granted,
					permissionRef.current?.canAskAgain,
				)
				if (status !== 'granted') {
					const result = await requestPermissionRef.current()
					status = mapPermission(
						result.granted,
						result.canAskAgain,
					)
					if (status !== 'granted') {
						return {
							ok: false as const,
							status,
							error:
								status === 'blocked'
									? 'Доступ к камере запрещён. Разрешите его в настройках системы, чтобы использовать фонарик.'
									: 'Нужен доступ к камере для фонарика Морзе.',
						}
					}
				}
				if (cancelled()) return { ok: false as const, status, error: 'Нажмите «Воспроизвести», чтобы включить фонарик.' }
				setSessionKey(gen)
				setSessionActive(true)
				setCameraReady(false)
				let nativeReady = false
				await new Promise<void>((resolve) => {
										// Safety timeout if onCameraReady never fires (emulator).
					const timer = setTimeout(done, 2500)
					function done () {
						clearTimeout(timer)
						const index = readyWaiters.current.indexOf(waiter)
						if (index >= 0) readyWaiters.current.splice(index, 1)
						signal?.removeEventListener('abort', done)
						resolve()
					}
					const waiter = { ready: () => { nativeReady = true; done() }, cancel: done }
					readyWaiters.current.push(waiter)
					signal?.addEventListener('abort', done, { once: true })
				})
				if (cancelled()) return { ok: false as const, status, error: 'Воспроизведение отменено.' }
				if (!nativeReady) return { ok: false as const, status, error: 'Камера не готова. Повторите запуск фонарика.' }
				return { ok: true as const }
			},
			async setTorch (on: boolean) {
				setTorchOn(on)
			},
			async release () {
				prepareGeneration.current += 1
				readyWaiters.current.splice(0).forEach(waiter => waiter.cancel())
				setTorchOn(false)
				setSessionActive(false)
				setCameraReady(false)
			},
		}
		registerTorchDriver(driver)
		return () => {
			registerTorchDriver(null)
			prepareGeneration.current += 1
			pendingWaiters.splice(0).forEach(waiter => waiter.cancel())
			setTorchOn(false)
			setSessionActive(false)
		}
		// Intentionally omit `permission`: grant must not tear down the driver.
	}, [])

	if (!sessionActive) {
		return null
	}

	return (
		<View style={styles.host} pointerEvents="none">
			<CameraView
				key={sessionKey}
				facing="back"
				enableTorch={torchOn && cameraReady}
				style={styles.camera}
				onCameraReady={() => {
					if (prepareGeneration.current !== sessionKey) return
					setCameraReady(true)
					const waiters = readyWaiters.current.splice(0)
					waiters.forEach(waiter => waiter.ready())
				}}
			/>
		</View>
	)
}

const styles = StyleSheet.create({
	host: {
		position: 'absolute',
		width: 1,
		height: 1,
		opacity: 0,
		overflow: 'hidden',
	},
	camera: {
		width: 1,
		height: 1,
	},
})
