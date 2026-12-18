# mobile-input-focus Specification

## Purpose

TBD - created by archiving change fix-keypad-and-github-updates. Update Purpose after archive.

## Requirements

### Requirement: Stable Android Keyboard Focus in Scrollable Screens
The app SHALL keep the soft keyboard open and preserve `TextInput` focus when tapping any numeric or text input inside `KeyboardScrollView` on Android and iOS.

#### Scenario: User taps Sets, Reps, KG, or Body Weight input
- **WHEN** the user taps a numeric `TextInput` inside `KeyboardScrollView`
- **THEN** `keyboardDidShow` updates layout padding without unmounting or re-parenting `RefreshControl`
- **AND** the focused `TextInput` remains focused and accepts typed digits without dismissing the keypad

#### Scenario: Pull-to-refresh while keyboard is open
- **WHEN** the soft keyboard is visible (`keyboardHeight > 0`)
- **THEN** `RefreshControl` remains mounted with `enabled={false}` instead of being set to `undefined`
- **AND** when the keyboard closes, `RefreshControl` re-enables (`enabled={true}`)
