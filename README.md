# Golf Lens

Golf Lens is a React Native app for scanning golf scorecards. The current build is a camera-first scanner: point at a card, tap Capture, and the app reads the score rows with on-device OCR and shows an editable front-nine grid with running totals.

## Current Build

The current app:

- Requests camera permission, and offers a retry or a Settings shortcut if it was denied.
- Opens the rear camera with `react-native-vision-camera` and shows a full-screen preview.
- Pauses the camera whenever the app leaves the foreground.
- Captures a still frame when the user taps Capture (photo output on iOS, snapshot on Android).
- Runs on-device text recognition with `@react-native-ml-kit/text-recognition`.
- Parses spatial OCR rows into player names, front-nine scores, and totals.
- Renders one editable row per player so any misread hole can be corrected by hand; totals update live.
- Highlights rows that need review and empty hole cells, and shows warning copy when no rows are detected, a row is incomplete, or a cell was unreadable.
- Keeps everything on device. There is no database, login, saving, or backend yet.

### Parsing Rules

`src/scorecardParser.ts` classifies every OCR token as one of three things:

- **Hole score** - resolves to 1-12, including single glyphs OCR commonly substitutes for a digit (`S` for 5, `B` for 8, `l` for 1). OCR sometimes merges a whole row into one long run of digits, which is split back apart.
- **Ignored column** - a well-formed number that is not a per-hole score (out/in totals, yardage, handicap index), or a word that is not a score cell. These never raise a warning.
- **Unreadable** - sits where a score should be but cannot be resolved (for example `4x0`). These are collected as `unreadableFrames` and drop the row to `review` confidence.

The distinction matters: treating an out total or a player name such as "Bob" as unreadable would flag a review on nearly every real scorecard.

## Key Files

- `App.tsx`: Main camera screen, permission flow, capture and OCR orchestration, editable score grid, warnings, and totals UI.
- `src/scorecardParser.ts`: Pure scorecard OCR parsing, token classification, score normalization, duplicate suppression, summaries, and warning selection.
- `android/app/src/main/AndroidManifest.xml`: Adds Android camera permission.
- `ios/GolfLens/Info.plist`: Adds iOS camera usage text: `This app uses the camera to scan golf score numbers.`
- `package.json` and `package-lock.json`: Adds `react-native-vision-camera`, `react-native-nitro-modules`, `react-native-nitro-image`, and `@react-native-ml-kit/text-recognition`.
- `ios/Podfile.lock`: Updated after installing iOS pods.
- `__tests__/App.test.tsx`: Covers rendering, status copy, the capture -> OCR -> editable rows flow, hole editing, reset, capture failures, and review highlighting.
- `__tests__/scorecardParser.test.ts`: Covers parser row extraction, duplicate rows, summaries, incomplete-row warnings, digit-like names, out totals, and unreadable cells.
- `jest.config.js` and `jest.setup.js`: Adds Jest mocks for the native camera module, mock camera device, mock photo capture output, and a spatial OCR fixture.
- `ios/GolfLens.xcodeproj/project.pbxproj`: Includes Xcode project updates and disables user script sandboxing for React Native iOS builds.
- `ios/GolfLens.xcodeproj/xcshareddata/xcschemes/GolfLens.xcscheme`: Xcode scheme upgrade metadata.

## Important iOS Notes

The app uses the camera, so iOS requires this permission in `Info.plist`:

```xml
<key>NSCameraUsageDescription</key>
<string>This app uses the camera to scan golf score numbers.</string>
```

Xcode's recommended setting `ENABLE_USER_SCRIPT_SANDBOXING = YES` caused the React Native iOS build to fail because the build script needed to write `ip.txt` into the app bundle. The project sets it to `NO` for Debug and Release.

The direct iPad Mini build succeeded after that fix:

```text
** BUILD SUCCEEDED **
```

## Running The App

Open the iOS project in Xcode from the CocoaPods workspace:

```sh
open ios/GolfLens.xcworkspace
```

Use the workspace, not `ios/GolfLens.xcodeproj`, so Xcode loads the app target and Pods together.

Start Metro in one terminal:

```sh
npm start
```

Run on iOS simulator:

```sh
npm run ios
```

List available iOS devices:

```sh
npx react-native run-ios --list-devices
```

Run on the connected iPad Mini used during setup:

```sh
npx react-native run-ios --udid 00008130-0001145E3EE3803A --no-packager
```

Use `--no-packager` when Metro is already running.

## iPad / Physical Device Setup

Developer Mode is per-device. Enabling it on an iPhone does not enable it on the iPad.

For a new iPad:

1. Plug the iPad into the Mac.
2. Unlock the iPad.
3. Tap `Trust This Computer` if prompted.
4. Open Xcode.
5. Go to `Window -> Devices and Simulators`.
6. Select the iPad and wait for Xcode to prepare it.
7. On the iPad, enable `Settings -> Privacy & Security -> Developer Mode` if it appears.
8. Restart the iPad if prompted.

If Developer Mode does not appear, connect the iPad to Xcode first. It generally only appears on iOS/iPadOS 16 or later after Xcode has seen the device.

## Checks

Run these before wrapping up changes:

```sh
npm test -- --runInBand
npm test -- --runInBand --watchman=false
npm run lint
npx tsc --noEmit
```

After native dependency changes, run:

```sh
cd ios
bundle exec pod install
```

## Git / Backup Status

The project is saved locally at:

```text
/Users/dariusmtaylor/Documents/GolfLens
```

The GitHub remote is:

```text
https://github.com/dartaylor8/GolfLens.git
```

GitHub Desktop has been used successfully to push changes when Terminal could not access GitHub credentials.

## Next Milestones

Suggested next path:

1. Improve OCR parsing for full scorecards, back nine, totals, and multiple players.
2. Add image preprocessing such as grayscale, contrast, and sharpening.
3. Draw the parser's `unreadableFrames` over the preview. The frames are already produced per row; what is missing is the mapping from OCR image coordinates to preview coordinates.
4. Persist confirmed scorecards locally.
5. Add a lightweight marketing-ready scan history screen.

OCR will not automatically recognize only golf scorecards. The app should make OCR behave like a scorecard scanner by combining:

- Stable live frame capture.
- Spatial grouping of OCR lines and elements.
- Image preprocessing such as grayscale, contrast, and sharpening.
- OCR for visible text and numbers.
- Golf-specific parsing for hole numbers, pars, scores, front 9, back 9, totals, and player names.
- Validation that rejects scans that do not look like scorecards.

The important user flow after OCR:

1. User frames the scorecard and taps Capture.
2. OCR finds candidate player rows and scores.
3. App shows recognized scores and totals in an editable grid.
4. App highlights rows that need review and any hole it could not fill.
5. User corrects those cells in place; totals update as they type.
