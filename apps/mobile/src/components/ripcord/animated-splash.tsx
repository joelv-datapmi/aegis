import { colors, fonts } from '@ripcord/ui'
import * as SplashScreen from 'expo-splash-screen'
import { useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { GAP_HALF_OFFSET, GAP_LOWER_D, GAP_UPPER_D, GAP_VIEWBOX, gapHeight } from './brand-mark'

/**
 * Visible width of the symbol on the native splash (app.json → expo-splash-screen `imageWidth`).
 * The overlay draws the same symbol at the same size and centre, so the hand-off from the
 * native splash to this view has no jump.
 */
const SPLASH_SYMBOL_WIDTH = 76

// One play per JS runtime. A warm start (activity recreated, JS context kept) skips straight to the app.
let played = false
export const splashAlreadyPlayed = () => played

const ease = Easing.bezier(0.4, 0, 0.2, 1)

/**
 * Brand hand-off after the native splash. The two halves draw together into one circle and
 * release back to the master offset (the exit gap), the wordmark settles in, then the overlay
 * fades to reveal the app, which has been mounting underneath the whole time. About 0.9 s,
 * shorter with Reduce Motion; a tap skips straight to the fade.
 */
export function AnimatedSplash({ onDone }: { onDone: () => void }) {
  const [gap] = useState(() => new Animated.Value(0)) // 0 = master offset, 1 = halves aligned
  const [word] = useState(() => new Animated.Value(0))
  const [fade] = useState(() => new Animated.Value(1))
  const [exiting, setExiting] = useState(false)
  const started = useRef(false)
  const exitStarted = useRef(false)

  const W = SPLASH_SYMBOL_WIDTH
  const k = W / GAP_VIEWBOX.w // dp per grid unit
  const H = gapHeight(W)
  const shift = GAP_HALF_OFFSET * k

  const exit = () => {
    if (exitStarted.current) return
    exitStarted.current = true
    setExiting(true)
    gap.stopAnimation()
    word.stopAnimation()
    Animated.timing(fade, { toValue: 0, duration: 220, easing: ease, useNativeDriver: true }).start(() => {
      played = true
      onDone()
    })
  }

  const start = async () => {
    if (started.current) return
    started.current = true
    const reduce = await AccessibilityInfo.isReduceMotionEnabled().catch(() => false)
    // Let this frame paint (it matches the native splash pixel-for-pixel), then drop the native splash.
    requestAnimationFrame(() => {
      void SplashScreen.hideAsync().catch(() => undefined)
      const sequence = reduce
        ? Animated.sequence([
            Animated.timing(word, { toValue: 1, duration: 160, useNativeDriver: true }),
            Animated.delay(160),
          ])
        : Animated.sequence([
            Animated.delay(60),
            Animated.timing(gap, { toValue: 1, duration: 200, easing: ease, useNativeDriver: true }),
            Animated.parallel([
              Animated.timing(gap, {
                toValue: 0,
                duration: 340,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
              }),
              Animated.sequence([
                Animated.delay(60),
                Animated.timing(word, { toValue: 1, duration: 280, easing: ease, useNativeDriver: true }),
              ]),
            ]),
            Animated.delay(120),
          ])
      sequence.start(({ finished }) => {
        if (finished) exit()
      })
    })
  }

  // Safety net: never hold the app behind the overlay if an animation callback is lost.
  useEffect(() => {
    const t = setTimeout(exit, 2500)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const upperX = gap.interpolate({ inputRange: [0, 1], outputRange: [0, -shift] })
  const lowerX = gap.interpolate({ inputRange: [0, 1], outputRange: [0, shift] })
  const wordY = word.interpolate({ inputRange: [0, 1], outputRange: [6, 0] })

  return (
    <Animated.View
      pointerEvents={exiting ? 'none' : 'auto'}
      onLayout={() => void start()}
      style={[StyleSheet.absoluteFill, styles.root, { opacity: fade }]}
      accessible
      accessibilityLabel="Aegis"
      accessibilityRole="image"
    >
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={exit}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      <View pointerEvents="none" style={{ width: W, height: H }}>
        <Animated.View style={{ position: 'absolute', left: 24 * k, top: 0, transform: [{ translateX: upperX }] }}>
          <Svg width={192 * k} height={96 * k} viewBox="44 25.5 192 96">
            <Path d={GAP_UPPER_D} fill={colors.ink} />
          </Svg>
        </Animated.View>
        <Animated.View style={{ position: 'absolute', left: 0, top: 109 * k, transform: [{ translateX: lowerX }] }}>
          <Svg width={192 * k} height={96 * k} viewBox="20 134.5 192 96">
            <Path d={GAP_LOWER_D} fill={colors.signal} />
          </Svg>
        </Animated.View>
        {/* Absolutely placed below the symbol so the symbol stays exactly where the native splash put it. */}
        <Animated.Text
          style={[styles.word, { top: H + 26, opacity: word, transform: [{ translateY: wordY }] }]}
          numberOfLines={1}
        >
          AEGIS
        </Animated.Text>
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', zIndex: 1000, elevation: 1000 },
  // Master wordmark spec: Geist Medium, uppercase, +0.14 em tracking.
  word: {
    position: 'absolute',
    left: -100,
    right: -100,
    textAlign: 'center',
    fontFamily: fonts.display,
    fontSize: 15,
    letterSpacing: 15 * 0.14,
    color: colors.ink,
    paddingLeft: 15 * 0.14,
  },
})
