# Aegis — Brand Guidelines

Aegis was previously named Ripcord. Technical identifiers that still contain the old name, such as the package id `com.ripcord.app` and the `@ripcord/*` workspace packages, are intentional and are not brand surfaces.

Version 1.1 · Direction B, "Gap"

## 1. The idea

**One value, split in two.** The symbol is a single circle cut horizontally. The upper half is the price you see. The lower half is the cash you actually get when you exit. The lower half sits behind the upper half. That offset is the *exit gap*: the difference Aegis measures.

The mark is calm and balanced, but slightly off-centre on purpose. It says "look closer" without alarm.

Brand attributes: intelligent, decisive, precise, trustworthy, independent, technical, calm under pressure, premium.

## 2. Construction

All geometry is on a 256-unit grid. `r` is the circle radius.

| Element | Value | Rule |
|---|---|---|
| Radius | 96 | `r` |
| Horizontal gap | 12 | `r / 8` |
| Offset | 24 | `r / 4`: upper half +12 right, lower half −12 left |
| Symbol bounds | 216 × 204 | Centred on (128, 128); 20-unit side margin |
| Reversed cut gap | 13 | Light-on-dark opens the gap 1 unit to counter irradiation |
| Small-size cut | gap 20, offset 32 | Used at 32 px and below |

The shape is two half-discs. It uses no strokes, gradients, shadows, filters or masks. The mark is point-symmetric about its centre.

The source is `branding/source/build.py`. It generates every master SVG and icon SVG source from these constants. Change geometry there, not in exported files. The PNG icons are rendered from `branding/icons/src/` at 1024 px (512 px for Play Store).

## 3. Colour

| Name | HEX | RGB | Use |
|---|---|---|---|
| Graphite | `#0D0E0C` | 13 14 12 | Primary background; app background |
| Bone | `#F2F1EB` | 242 241 235 | Upper half on dark; text on dark; light background |
| Signal | `#F28B45` | 242 139 69 | Lower half on dark; the only accent |
| Signal Deep | `#C8581B` | 200 88 27 | Lower half on light backgrounds |

Contrast (WCAG):

- Bone on Graphite: 17.1 : 1.
- Signal on Graphite: 7.9 : 1.
- Signal Deep on Bone: 3.8 : 1. This passes the 3 : 1 graphics threshold.
- Signal on Bone is only 2.2 : 1. Never use Signal on light backgrounds; use Signal Deep.

Signal is the only accent. Use it for the lower half of the mark and for critical states. Do not use it for decoration. Do not make it neon, saturate it further, or add gradients.

Print values are not yet specified. Get CMYK and Pantone matches from a print proof, not from screen conversion.

## 4. Logo versions

Files are in `branding/master/`. All are pure vector SVG with a `viewBox`, outlined type, and no raster images, external fonts or filters.

| Version | File | When |
|---|---|---|
| Horizontal (primary) | `aegis-horizontal.svg` | Default on Graphite |
| Horizontal, light | `aegis-horizontal-on-light.svg` | Bone or white backgrounds |
| Stacked | `aegis-stacked*.svg` | Square or narrow spaces |
| Symbol | `aegis-symbol*.svg` | App icon, avatars, favicon, tight spaces |
| Symbol, small cut | `aegis-symbol-small*.svg` | 32 px and below |
| Wordmark | `aegis-wordmark*.svg` | When the symbol already appears nearby |
| One colour | `*-black.svg`, `*-white.svg` | Single-colour printing, engraving, overlays |

Suffixes:

- No suffix: on Graphite.
- `-on-light`: on Bone or white.
- `-black` / `-white`: one colour.

## 5. Wordmark

- Typeface: **Geist Medium** (SIL Open Font License; logo use is allowed). It is the same family the app uses.
- Set in uppercase "AEGIS" with +0.14 em tracking. No pair kerning is needed.
- Cap height is 86 units, about 0.42 of the symbol height.
- The wordmark is converted to outlines. Never re-type it.

## 6. Lockup spacing

- Horizontal: the gap from symbol to wordmark is `r / 2` (48 units). The wordmark's cap height is centred on the symbol's vertical centre.
- Stacked: the symbol is centred above the wordmark, with `r / 2` between them.
- Do not change these ratios. Scale the whole lockup instead.

## 7. Clear space

Keep a clear space of **X** on every side, where X is the height of the symbol's upper half (`r`, 96 units at master size). For the horizontal lockup at 256 units tall, X is about 37% of the lockup height. No text, edges or other graphics may enter this area.

## 8. Minimum sizes

| Version | Digital minimum | Print minimum |
|---|---|---|
| Symbol | 16 px (use the small cut ≤ 32 px) | 5 mm |
| Horizontal lockup | 24 px tall (≈ 68 px wide) | 8 mm tall |
| Stacked lockup | 48 px tall | 15 mm tall |
| Wordmark only | 10 px cap height | 3 mm cap height |

## 9. Backgrounds

Approved:

- Graphite: primary.
- Bone: use `-on-light`.
- White: use `-on-light` or `-black`.
- Signal: use `-black` or `-white` only. Never place the two-colour mark on Signal.
- Photography: use a one-colour version on a calm, low-detail area. Check the contrast.

## 10. Misuse

Never:

- Close the gap, or change the offset or its direction.
- Swap the halves, so that orange is on top.
- Rotate, mirror, skew or stretch the mark.
- Use outlines, gradients, shadows, glows, bevels or textures.
- Recolour it outside the palette, or use Signal on light backgrounds.
- Put the two-colour mark on busy images or on Signal.
- Re-type the wordmark in another font, or change its tracking.
- Animate the halves apart beyond the master offset as a "logo". Motion may show the offset opening, but it must rest at the master geometry.

## 11. App icons

Files are in `branding/icons/`. Their SVG sources are in `branding/icons/src/`.

| Asset | File | Spec |
|---|---|---|
| Master icon | `app-icon-master.png` | 1024 × 1024. Symbol at 50% width on Graphite. Used as Expo `icon` |
| Adaptive foreground | `app-icon-foreground.png` | 1024 × 1024, transparent. Symbol at 40.7% width (44 dp of 108 dp), inside the 66 dp safe zone |
| Adaptive background | `app-icon-background.png` | 1024 × 1024 solid Graphite |
| Monochrome (themed) | `app-icon-monochrome.png` | 1024 × 1024, white on transparent. Android 13+ tints it |
| Play Store | `play-store-icon.png` | 512 × 512 full-bleed square. Google Play applies the mask |

The app copies the files in `apps/mobile/assets/images/`, which `app.json` already references:

- `icon.png`
- `android-icon-foreground.png`
- `android-icon-background.png`
- `android-icon-monochrome.png`
- `splash-icon.png` (symbol only, shown at 76 dp on Graphite)
- `favicon.png` (48 px, small cut)

Tests are in `branding/previews/icon-size-comparison.png`:

- Masks: circle, squircle, rounded square, teardrop and square.
- The themed icon.
- A size ladder from 192 px down to 24 px.
- The icon beside other launcher icons, on dark and on light.

### Launch animation

The native Android splash shows the symbol at 76 dp, centred on Graphite. On first paint, `AnimatedSplash` (`apps/mobile/src/components/ripcord/animated-splash.tsx`) draws the same symbol at the same size and position, so the hand-off has no jump. Then:

1. The two halves slide together into one aligned circle (200 ms).
2. They release back to the master offset (340 ms, ease-out), and the AEGIS wordmark fades in below.
3. The overlay fades out (220 ms) to reveal the app, which has been mounting underneath.

The whole sequence takes about 0.9 s. With Reduce Motion on, the halves stay still and only the wordmark and the fade play. A tap skips to the fade. The animation always comes to rest at the master geometry.

## 12. Previews

`branding/previews/`:

- `dark-background.png`
- `light-background.png`
- `icon-size-comparison.png`

The concept exploration (Round 1) is archived in `branding/concepts/`.

## 13. Open items

- **Trademark clearance.** This has not been checked. Run a professional search before public launch. Split-circle marks are common, and the protectable detail is the offset.
- **iOS icon.** `apps/mobile/assets/expo.icon` still holds the Expo default. The app ships on Android only, so it is unchanged.
- **Concept archive.** `branding/concepts/` is the Round 1 exploration and shows the old name in its lockups. It is kept as a historical record.
- **Print colours.** CMYK and Pantone values need a proof.
