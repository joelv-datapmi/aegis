import { colors } from '@ripcord/ui'
import { View } from 'react-native'
import Svg, { Path } from 'react-native-svg'

/**
 * Aegis "Gap" symbol, drawn from the master geometry in branding/master/aegis-symbol.svg
 * (256 grid, r = 96, reversed-cut gap 13, offset 24). The viewBox is cropped to the symbol's
 * ink bounds (216 × 205) so `width` is the visible width, matching the native splash icon.
 */
export const GAP_VIEWBOX = { x: 20, y: 25.5, w: 216, h: 205 } as const
export const GAP_UPPER_D = 'M44 121.5 A96 96 0 0 1 236 121.5 Z'
export const GAP_LOWER_D = 'M20 134.5 A96 96 0 0 0 212 134.5 Z'
/** Horizontal offset of each half from the shared centre, in grid units (half of the 24-unit offset). */
export const GAP_HALF_OFFSET = 12

export function gapHeight(width: number) {
  return (width * GAP_VIEWBOX.h) / GAP_VIEWBOX.w
}

export function GapSymbol({
  width,
  upper = colors.ink,
  lower = colors.signal,
}: {
  width: number
  upper?: string
  lower?: string
}) {
  const { x, y, w, h } = GAP_VIEWBOX
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Svg width={width} height={gapHeight(width)} viewBox={`${x} ${y} ${w} ${h}`}>
        <Path d={GAP_UPPER_D} fill={upper} />
        <Path d={GAP_LOWER_D} fill={lower} />
      </Svg>
    </View>
  )
}
