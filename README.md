# iOS PWA Keyboard Fix

Fix iOS PWA keyboard scroll jumps and hidden inputs — React hooks for fixed bottom input bars.

Available on [Live demo](https://ios-pwa-keyboard-fix.vercel.app/) · [GitHub](https://github.com/Crscristi28/ios-pwa-keyboard-fix) · [Architecture](docs/ARCHITECTURE.md) · [Common mistakes](docs/COMMON-MISTAKES.md) · [cristianb.cz](https://cristianb.cz)

![version](https://img.shields.io/github/v/tag/Crscristi28/ios-pwa-keyboard-fix?label=version&color=ea580c) ![license](https://img.shields.io/badge/license-MIT-blue) ![react](https://img.shields.io/badge/react-18%20%7C%2019-61dafb) ![typescript](https://img.shields.io/badge/typescript-5-3178c6) ![status](https://img.shields.io/badge/npm-coming%20soon-lightgrey)

A React implementation for fixed bottom input bars in iOS PWAs and Safari. It prevents Safari from scrolling the document on focus, and keeps the input bar above the keyboard reliably across keyboard switches, scrolling, and rotations.

Most workarounds react after the page has already jumped. This fix **pre-lifts** the input bar before focus, then uses the Visual Viewport API to learn the stable keyboard height for future interactions — without per-device whitelists.

> **Status:** v0.1.0 — live demo + reference implementation. The hooks will be published to npm as `ios-pwa-keyboard-fix` in a future release.

## The bug, in two symptoms

When a user taps a textarea inside a `position: fixed` bottom input bar on iOS Safari or a PWA, two things happen unpredictably:

1. **Safari scrolls the document on focus.** The page jumps upward as Safari predictively decides the textarea is not visible. The input bar appears to lift, but the rest of the layout has shifted.
2. **Safari does not scroll, and the keyboard covers the input.** Safari decides the textarea is already visible (it isn't), so it leaves the document alone. The keyboard rises and the input bar stays hidden behind it.

Both behaviors are nondeterministic — the same tap can produce either result depending on the iOS version, the page's scroll position, or whether the keyboard was just dismissed. They both stem from Safari's pre-focus visibility check, which we cannot disable but can pre-empt.

## Demo

**[Live demo →](https://ios-pwa-keyboard-fix.vercel.app/)**

Open it on a real iOS device. The "Add to Home Screen" install gives the closest reproduction of a real PWA.

- Toggle **Fix OFF** in the header — tap the textarea and observe the document jump or the hidden input.
- Toggle **Fix ON** — tap the textarea, switch between text and emoji keyboards with the globe key, scroll the page while the keyboard is open. The input bar stays pinned and the document does not move.
- The state panel above shows live `visualViewport.height`, `keyboardHeight`, and `scrollY`.

## Install

```bash
# coming soon
npm install ios-pwa-keyboard-fix
```

For now, copy the four files in [`demo/src/lib/`](demo/src/lib/) into your project — `useKeyboardHeight.ts`, `useScrollLock.ts`, `device.ts`, and `index.ts`. They have no external dependencies beyond `react`.

## Usage

```tsx
import {
  useKeyboardHeight,
  useScrollLock,
} from "./lib";

export function InputBar() {
  const { keyboardHeight, isKeyboardVisible, triggerPreLift } =
    useKeyboardHeight();
  useScrollLock(isKeyboardVisible);

  return (
    <div
      className="fixed bottom-0 left-0 right-0"
      style={{
        transform: keyboardHeight > 0
          ? `translateY(-${keyboardHeight}px)`
          : "none",
      }}
    >
      <textarea
        onMouseDown={(e) => {
          triggerPreLift();
          e.currentTarget.focus({ preventScroll: true });
          e.preventDefault();
        }}
      />
      {/* every other interactive element in the bar uses onMouseDown
          and calls triggerPreLift on close-the-keyboard actions */}
      <button onMouseDown={triggerPreLift} onClick={onSend}>Send</button>
    </div>
  );
}
```

Layout matters as much as the hooks. The page must use this structure or the fix will not hold:

```css
html, body, #root {
  height: 100%;
  overflow: hidden;
}
```

```tsx
<div className="h-[100dvh] flex flex-col overflow-hidden">
  <header style={{ touchAction: "none" }}>...</header>
  <main className="min-h-0 flex-1 overflow-y-auto">
    {/* page scrolls inside main, never on window */}
  </main>
  <InputBar />
</div>
```

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the full reasoning.

## How it works

`onMouseDown` dispatches **before** the focus event on iOS Safari. We use that window to move the input bar to its keyboard-open position. By the time Safari's pre-focus visibility check runs, the textarea is already where it would be after the keyboard opens, so Safari has no reason to scroll the document.

The keyboard height itself is measured live via the Visual Viewport API. iOS reports values that drift slightly during transitions (opening, switching text ↔ emoji, mid-frame artifacts during scroll), so the hook waits 80 ms for the value to stay constant before committing. That filter replaces the per-device whitelist used by older approaches.

A scroll-lock safety net handles the one case `onMouseDown` cannot cover: when the user switches between text and emoji keyboards using the globe key. That happens on the OS keyboard, not on the DOM, so there is no event for us to pre-lift on. The lock activates only while the keyboard is visible and snaps `window.scrollY` back to 0.

## Glossary

**Pre-lift** — Moving the input bar to the keyboard's known height before the focus event fires. Triggered from `onMouseDown` (which fires before focus on iOS), so Safari sees the textarea as already at its keyboard-open position and skips its scroll prediction.

**Stability filter** — Waiting for the Visual Viewport's reported keyboard height to stay constant for 80 ms before committing it. iOS emits chaotic transient values during keyboard transitions; the filter rejects those without needing a hardcoded list of valid heights per device.

**Anchor / snap** — In earlier versions, valid keyboard heights were hardcoded per device (`[344, 397]` for iPhone Face ID portrait) and the hook snapped each reading to the nearest one. The current version replaces that with the stability filter, which works on any device without configuration.

## Implementation notes

- Convert every interactive element in the input bar from `onClick` to `onMouseDown`. `onClick` fires after focus, which is too late.
- Use `transform: translateY(...)` for the lift, not `bottom: ...`. `transform` is GPU-accelerated and avoids reflow.
- `useRef` for the saved keyboard height — it survives re-renders and is read synchronously by `triggerPreLift`.
- The pre-lift trigger only acts while the keyboard is currently visible. Tapping a button while the keyboard is closed must not lift the bar.
- The scroll lock is conditional and scoped to the input bar's keyboard state. Locking the document scroll globally breaks modal inputs.
- `touch-action: none` on non-scrollable elements (header, fixed status bars). Without it, iOS rubber-band scrolling drags the layout viewport and your fixed input bar with it.
- `orientationchange` resets the saved height. A keyboard height learned in portrait is meaningless in landscape and vice versa.

## Browser support

- **iOS Safari & PWA (16+):** primary target, fully tested on iPhone with Face ID portrait
- **iPad Safari:** untested in this version; no Input Accessory Bar on iPad changes some assumptions
- **Older iPhones (Touch ID, SE/7):** different viewport math, untested
- **Android Chrome:** does not need this fix. Use [VirtualKeyboard API](https://developer.mozilla.org/en-US/docs/Web/API/VirtualKeyboard_API) on Chrome 94+.
- **Desktop browsers:** the hooks are no-ops because there is no virtual keyboard.

## Why another fix

Most existing solutions react **after** Safari has already scrolled — they detect the scroll and try to snap it back, which produces a visible flash and only sometimes works. This fix prevents the scroll from happening at all, by acting in the `onMouseDown` window before Safari's visibility check.

The other key difference is that the layout structure is treated as part of the fix, not as preconditions. Locking the document scroll, structuring `<main>` as the only scrollable region, and disabling touch-action on the header are all required for the lift to hold during scroll and rotation.

## Development

```bash
git clone https://github.com/Crscristi28/ios-pwa-keyboard-fix.git
cd ios-pwa-keyboard-fix/demo
npm install
npm run dev -- --host
```

Open the network URL on a real iOS device. The simulator does not reproduce the bug accurately.

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — full mechanism, why each piece exists, design decisions
- [`docs/COMMON-MISTAKES.md`](docs/COMMON-MISTAKES.md) — what people get wrong and how to debug

## License

MIT — see [LICENSE](LICENSE).

## Author

Cristian Bucioaca — [cristianb.cz](https://cristianb.cz)
