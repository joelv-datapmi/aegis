# Design

- Tokens: `packages/ui/src/index.ts` — colors/spacing/radius/type extracted
  verbatim from the OpenDesign project (`assets/ripcord.css`). Dark theme
  only; `signal` orange is the primary action color, risk tones are
  low/moderate/elevated/critical.
- Components: `apps/mobile/src/components/ripcord/ui.tsx` (`Screen`, `TopBar`,
  `PrimaryButton`, `BottomSheet`, `StateBanner`, risk badges, etc.) built on
  native RN primitives. `Screen` applies safe-area top padding and, for
  non-scroll screens, `flex: 1` so flex children fill the viewport.
- Demo numbers in `demo-data.ts` are the exact OpenDesign fixtures
  (total market $24,850.00, estimated exit $22,410.00, gap −9.8%), always
  labelled as an illustrative demo sample.
- Screens: onboarding, tabs (overview / portfolio / intelligence / wallet),
  token, exit-reality, emergency-exit, whale-watch, liquidity-pulse, settings
  (cluster), tools (QA wallet actions from the scaffold).
