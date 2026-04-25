# Architecture

This document explains how the fix works end to end — what each piece does, why it exists, and what we tried before that didn't work. It is written for someone who is going to read [`demo/src/lib/`](../demo/src/lib/) and adapt it to their own app.

## Contents

1. [The pre-focus visibility check](#the-pre-focus-visibility-check)
2. [Pre-lift, in detail](#pre-lift-in-detail)
3. [Measuring the keyboard with Visual Viewport](#measuring-the-keyboard-with-visual-viewport)
4. [Stability filter vs. per-device whitelist](#stability-filter-vs-per-device-whitelist)
5. [Refs vs. state in `triggerPreLift`](#refs-vs-state-in-triggerprelift)
6. [Layout structure as part of the fix](#layout-structure-as-part-of-the-fix)
7. [Scroll lock as a safety net](#scroll-lock-as-a-safety-net)
8. [Orientation handling](#orientation-handling)
9. [Why every interactive element uses `onMouseDown`](#why-every-interactive-element-uses-onmousedown)
10. [The pre-lift gate (`isKeyboardVisible`)](#the-pre-lift-gate-iskeyboardvisible)

---

## The pre-focus visibility check

When a user taps a focusable element on iOS Safari, the browser runs a synchronous visibility check **before** the focus event fires. The check decides whether the element will be visible after the keyboard opens. The decision drives one of two behaviors:

- **"Not visible"** → Safari scrolls the document so that, after the keyboard rises, the element is in view.
- **"Visible"** → Safari does nothing extra. The keyboard rises and whatever was visible stays visible.

There are two failure modes for a fixed bottom input bar:

1. Safari decides "not visible" even though we (the developers) know the input bar will float to its correct position once the keyboard is up. Result: the document jumps.
2. Safari decides "visible" — but the input bar uses `position: fixed; bottom: 0` and Safari has not yet computed the new visual viewport. The keyboard rises, the bar stays where it was, and the textarea is hidden behind the keyboard.

We cannot disable the check or read its decision. We can only make sure the input bar is already at its keyboard-open position **before** the check runs, so the "visible" branch always wins.

## Pre-lift, in detail

The pre-focus visibility check runs during the focus event. The window we can act in is the gap between the user's tap and the focus event firing. On iOS Safari, the event order on a tap inside an input is:

1. `pointerdown`
2. `mousedown`
3. (focus event)
4. `pointerup`
5. `mouseup`
6. `click`

`mousedown` fires **before** focus. That is our pre-lift moment.

```tsx
<textarea
  onMouseDown={(e) => {
    triggerPreLift();
    e.currentTarget.focus({ preventScroll: true });
    e.preventDefault();
  }}
/>
```

`triggerPreLift()` updates `keyboardHeight` to the last known value, which causes the `transform: translateY(...)` on the input bar wrapper to apply on the next render. That render runs synchronously inside the React event handler.

`focus({ preventScroll: true })` is a belt-and-braces — it tells Safari not to scroll the document for the focus call, even if its visibility check decides it should. The two together (pre-lifted bar + suppressed focus scroll) are what makes the document stay still.

`e.preventDefault()` blocks the default `mousedown` behavior so we can take over the focus call ourselves. Without it, Safari's own focus handling runs and may scroll despite `preventScroll`.

## Measuring the keyboard with Visual Viewport

The Visual Viewport API reports the size and offset of the visible portion of the page — the portion not covered by chrome or keyboards. On iOS Safari:

```ts
const baseline = window.innerHeight;          // layout viewport, set at mount
const visible  = window.visualViewport.height; // visual viewport, live
const keyboard = baseline - visible;
```

That math works for a stable reading. The complication is that iOS does not emit a single `resize` event when the keyboard opens. It emits several:

- A first event when the keyboard begins animating in (Phase 1).
- A second event when the keyboard finishes, which on iPhone includes the **Input Accessory Bar** (the row above the keyboard with autocomplete suggestions and the dictation button — Phase 2).
- Additional events during scroll while the keyboard is open, especially when iOS is computing whether to expand or collapse Safari's URL bar.
- More events when the user switches between text and emoji keyboards.

Each event reports a different `visualViewport.height`. Phase 1 is smaller than Phase 2 by the IAB height (about 50px). Mid-transition events report values that don't correspond to any final keyboard position.

If we commit every reading directly, the input bar jitters during transitions and may end up positioned for an intermediate value that no longer applies.

## Stability filter vs. per-device whitelist

There are two ways to handle the noisy stream of viewport heights.

**Per-device whitelist.** Hardcode the valid heights per device and context (iPhone Face ID PWA portrait: `[403, 456]`, iPhone Face ID Safari portrait: `[344, 397]`, iPad: …). Every reading is snapped to the nearest whitelisted value. Drifting reads during scroll snap back to the same anchor, so the bar stays still.

**Stability filter.** Wait for the value to stop changing for `STABILITY_MS` (80 ms in this implementation). Any new reading within that window resets the timer. Only a value that survives the timer is committed.

```ts
let stabilityTimer = null;
let pendingValue = 0;

const handleResize = () => {
  const calc = baselineHeight - viewport.height;
  if (calc < 30) { /* keyboard closed — commit immediately */ return; }

  pendingValue = calc;
  if (stabilityTimer) clearTimeout(stabilityTimer);
  stabilityTimer = setTimeout(() => {
    setKeyboardHeight(pendingValue);
  }, STABILITY_MS);
};
```

The whitelist is more deterministic and more accurate (it knows the "real" height even from a single noisy read), but it requires per-device measurement and breaks on devices the developer hasn't tested. The stability filter has no such requirement — it works on any device with no configuration. The trade-off is an 80 ms latency on the initial keyboard open.

This implementation uses the stability filter. The whitelist is documented in [`COMMON-MISTAKES.md`](COMMON-MISTAKES.md) for cases where the filter is not enough.

## Refs vs. state in `triggerPreLift`

`triggerPreLift` is called from an `onMouseDown` handler. The handler captures whatever the closure sees at render time. If we read `isKeyboardVisible` from `useState`, the captured value can be stale by the time the user taps a button — particularly for handlers that mounted before the keyboard opened.

```ts
// stale: isKeyboardVisible captured from a previous render
const triggerPreLift = () => {
  if (isKeyboardVisible && savedHeight.current > 0) {
    setKeyboardHeight(savedHeight.current);
  }
};
```

The fix is to mirror the visibility flag in a ref and read the ref inside the trigger:

```ts
const isVisibleRef = useRef(false);
// ...inside handleResize, after setIsKeyboardVisible:
isVisibleRef.current = true;

const triggerPreLift = () => {
  if (isVisibleRef.current && savedHeight.current > 0) {
    setKeyboardHeight(savedHeight.current);
  }
};
```

`useRef` reads always return the latest value, regardless of which render the closure was created in.

## Layout structure as part of the fix

The hooks alone do not eliminate document drift. The page layout has to make the document scroll impossible, so that any prediction Safari might make has nothing to act on. The required structure:

```css
html, body, #root {
  height: 100%;
  overflow: hidden;
}
```

```tsx
<div className="h-[100dvh] flex flex-col overflow-hidden">
  <header style={{ touchAction: "none" }}>...</header>
  <StatusPanel />          {/* fixed-height block, also touchAction: none */}
  <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
    {/* the only scrollable region */}
  </main>
  <InputBar />              {/* position: fixed; bottom: 0 */}
</div>
```

Why every piece:

- **`html, body, #root` overflow: hidden** — the page as a whole never scrolls. `window.scrollY` is always 0, so any predictive scroll Safari attempts has nowhere to go.
- **`100dvh` on the app container** — dynamic viewport height that reflects the visible area. `100vh` would include the area Safari's URL bar covers and break the layout.
- **`min-h-0` on `<main>`** — flex children have an implicit `min-height: auto` (the height of their content), which overrides `overflow: auto`. `min-h-0` releases that constraint so `<main>` actually scrolls.
- **`overflow-y-auto` on `<main>`** — content scrolls inside this region, never on the window.
- **`overscroll-contain`** — when the user scrolls past the top or bottom of `<main>`, the gesture does not bubble to a non-existent ancestor scroll.
- **`touch-action: none` on header and status panel** — these are non-scrollable but iOS rubber-band scrolling treats any touch target as a scroll candidate. Without `touch-action: none`, dragging on the header drags the layout viewport, which on iOS Safari drags fixed elements with it.

## Scroll lock as a safety net

`onMouseDown` covers taps on DOM elements we own. It does not cover taps on the OS keyboard itself. The most common case is the globe key (text ↔ emoji switch). When the user taps it, the keyboard mode changes, the visual viewport resizes, and Safari may run another visibility check. There is no DOM event for us to pre-lift on.

`useScrollLock(active)` watches for any change in `window.scrollY` while the input bar is in its keyboard state, and snaps it back to 0. The lock is **conditional** — outside of the keyboard state the page scrolls normally. It is **scoped** — it only applies while `isKeyboardVisible`. A global scroll lock breaks modals and other inputs.

```ts
useEffect(() => {
  if (!active) return;
  const preventScroll = () => {
    if (window.scrollY > 0) window.scrollTo(0, 0);
  };
  window.addEventListener("scroll", preventScroll);
  return () => window.removeEventListener("scroll", preventScroll);
}, [active]);
```

In practice, with the layout structure above, `window.scrollY` is rarely nonzero anyway because the page does not scroll. The lock is a safety net for cases where the structure is partly violated, or where Safari's URL-bar logic briefly moves the layout viewport.

## Orientation handling

Keyboard heights measured in portrait do not apply in landscape and vice versa. The visual viewport, the layout viewport, and the keyboard itself are all different shapes.

`orientationchange` resets the entire hook state:

```ts
const handleOrientationChange = () => {
  if (stabilityTimer) clearTimeout(stabilityTimer);
  pendingValue = 0;
  savedHeight.current = 0;
  hasOpenedOnce.current = false;
  isVisibleRef.current = false;
  setKeyboardHeight(0);
  setIsKeyboardVisible(false);
  setTimeout(() => { baselineHeight = window.innerHeight; }, 200);
};
```

The 200 ms delay before re-baselining lets iOS finish the rotation animation. Without it, `window.innerHeight` reads a transitional value that is neither portrait nor landscape.

## Why every interactive element uses `onMouseDown`

Every focus-capable or focus-affecting element in the input bar must use `onMouseDown` instead of `onClick`. `onClick` fires *after* focus, which is too late.

This applies even to elements that don't open the keyboard, like an Attach button that opens a system file picker. Two reasons:

1. If the textarea has focus and the user taps Attach, `onClick` would briefly let Safari think focus is shifting — which on iOS sometimes triggers an extra visibility check on the textarea before the picker opens. `onMouseDown` runs early enough to set up the bar before Safari decides anything.
2. `onClick` on iOS has a small but real delay and is occasionally swallowed by Safari's gesture detection. `onMouseDown` is reliable.

The pattern is: every interactive element gets `onMouseDown={triggerPreLift}` and its real handler stays on `onClick`.

## The pre-lift gate (`isKeyboardVisible`)

`triggerPreLift` would naively read "if we have a saved height, lift the bar." That breaks for buttons. Tapping a button while the keyboard is closed should not lift the bar — there is no keyboard to lift it to.

```ts
const triggerPreLift = () => {
  if (
    hasOpenedOnce.current &&
    savedHeight.current > 0 &&
    isVisibleRef.current   // ← the gate
  ) {
    setKeyboardHeight(savedHeight.current);
  }
};
```

The gate ensures pre-lift only acts when the keyboard is actually open. The textarea's own `onMouseDown` does not need the gate because the focus call right after will open the keyboard — but only the textarea is in that situation. Buttons that close the keyboard (Send, Attach with picker) want the gate, because the keyboard is open at the moment of the tap and we want the bar to stay where it is until the keyboard animates away.
