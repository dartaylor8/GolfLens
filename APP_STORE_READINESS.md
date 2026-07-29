# APP_STORE_READINESS.md

Last updated: 2026-07-29
Owner: Darius + Codex + Claude
App: GolfLens

## Submission Target

- Platform: iOS (primary), Android (secondary)
- Current phase: MVP stabilization
- Current blocker: release documentation and App Store packaging work are incomplete

## Readiness Snapshot

| Area | Status | Notes | Last Updated |
| --- | --- | --- | --- |
| Core user flow (camera -> OCR -> totals) | In progress | Fixed OCR parser bugs (digit-like player names such as "Bob"/"Sol" and out/in totals were wrongly flagged unreadable; a truly unreadable cell was silently reported as high confidence). Score grid is now editable per row with a visible needs-review highlight and empty-cell highlight. Camera now pauses when backgrounded, capture failures show friendly copy instead of raw error text, and permission denial offers a Settings shortcut. Still need image preprocessing, back nine, and multi-scan stability. | 2026-07-29 |
| Onboarding | Not started | Need first-run guidance and permission education screen. | 2026-05-28 |
| Settings screen | Not started | Required for production readiness standard. | 2026-05-28 |
| Privacy/help screen | Not started | Add plain-language data handling and support guidance. | 2026-05-28 |
| Support/credits screen | Not started | Add support contact and credits/licenses where needed. | 2026-05-28 |
| Local save behavior | Not started | Add and validate local persistence for scan history/settings if in scope. | 2026-05-28 |
| Release-mode validation | In progress | Device builds have run; release/archive checklist not complete. | 2026-05-28 |
| Automated core-logic tests | In progress | Expanded coverage: digit-like names, out-total columns, unreadable-cell review flagging, capture -> OCR -> editable-row flow, per-hole edits, reset, capture failure, and no-rows-detected. 18 tests passing; `npx tsc --noEmit` and `npm run lint` both clean. Still need device-level/manual coverage. | 2026-07-29 |
| Manual smoke checklist | Not started | Create and track repeatable launch/onboarding/scan test passes. | 2026-05-28 |
| App Store metadata draft | Not started | Name, subtitle, description, keywords, screenshots not drafted. | 2026-05-28 |
| App privacy label draft | Not started | Required before TestFlight/App Review. | 2026-05-28 |
| Privacy policy draft/url | Not started | Draft file + hosted URL needed for submission. | 2026-05-28 |
| App Review checklist/notes | Not started | Required before submission. | 2026-05-28 |
| TestFlight plan | Not started | Build distribution and tester flow not documented yet. | 2026-05-28 |

## Required Docs Checklist

- [ ] DEVELOPMENT.md
- [ ] IOS_DEPLOYMENT.md
- [ ] APP_REVIEW_CHECKLIST.md
- [ ] TESTFLIGHT_PLAN.md
- [ ] PRIVACY_NOTES.md
- [ ] APP_PRIVACY_LABEL_DRAFT.md
- [ ] privacy-policy-draft.md
- [ ] APP_STORE_METADATA_DRAFT.md
- [ ] ASSET_CHECKLIST.md
- [ ] ACCESSIBILITY_CHECKLIST.md
- [ ] CHANGELOG.md
- [ ] KNOWN_ISSUES.md
- [ ] RELEASE_CHECKLIST.md

## Update Log (Append Only)

- 2026-05-28 - Codex: Created App Store readiness tracker and baseline status.
- 2026-07-29 - Claude: Fixed three scorecard-parser bugs (digit-like player names and out/in totals wrongly flagged as unreadable score cells; a genuinely unreadable cell wrongly reported as high confidence). Added editable-row review/empty-cell highlighting, camera foreground/background lifecycle, friendly capture-error copy, permission-denied Settings shortcut, and accessibility labels/roles across controls. Expanded parser and app test coverage to 18 passing tests; `tsc` and `lint` clean. Updated README to match current (non-live-scan) capture flow.
