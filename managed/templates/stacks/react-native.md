# Stack pack: React Native (Expo or bare)

Read by `/prd` phase B only. Proposals, not rules: check every command and flag against the versions in the
manifest and the scripts the project already has, and write only what the user approves.
Commands are shown bare: write them in `workflow-rules` through the project's package manager (its exec or a script).

## Detect
`react-native` in dependencies; `expo` and `app.json`/`app.config.*` (Expo); `ios/` and `android/` (bare or
prebuild); `eas.json` (EAS builds and updates).

## Quiet commands (workflow-rules)
- Types: `tsc --noEmit --pretty false`.
- Lint: errors only (`eslint . --quiet` or `biome check --diagnostic-level=error`).
- Unit and component tests: Jest with the project preset (`jest-expo` or `react-native`), `jest --silent`
  (targeted: pass the file); React Native Testing Library.
- Expo health: `expo-doctor` after dependency changes only.
- Default verification: types + lint + targeted tests. Native builds are slow and need devices: never in the
  default verification.
- Runtime check (optional, for `qa`): Maestro flows in `.maestro/` with `maestro test <flow>` when the project has
  them and a simulator or device is available; otherwise NOT VERIFIED with the reason.

## Topic files to propose (engineering-rules/references)
- `navigation.md` (Expo Router or React Navigation: where screens live, params, deep links).
- `server-state.md`, `storage.md` (secure storage for tokens, never plain AsyncStorage for secrets).
- `platform-differences.md` (`Platform.select`, `.ios.tsx`/`.android.tsx` files, permissions).
- `releases.md` (app version, build number, minimum supported version, OTA channels: who may publish).
- `env-and-config.md` (`EXPO_PUBLIC_` variables are public), `i18n.md`, `forms.md` when present.

## Review and testing hints
- A secret in `EXPO_PUBLIC_` or app config is blocking.
- A change that needs a new native module or permission must say so in the design (it needs a new build, not an
  OTA update).

## Confirmation before critical commands (workflow.json)
Built in: `eas submit`, `eas update`, `expo publish`, `npm publish` ask the user first (they reach users' phones).
Propose as confirmation entries (`guard.askCommands`, `opencode.bashAsk`): `fastlane`, and `eas build` (it costs
build credits) unless the user wants agents to start builds freely.
