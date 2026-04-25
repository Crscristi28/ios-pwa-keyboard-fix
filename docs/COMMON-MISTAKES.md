# Common mistakes

Things people get wrong when implementing this fix, in roughly the order they tend to come up. Each entry has the symptom, the cause, and what to do instead.

## 1. `onClick` instead of `onMouseDown`

**Symptom.** The first tap still produces a document jump. Subsequent taps may work intermittently.

**Cause.** `onClick` fires after the focus event. By the time your handler runs, Safari has already executed its visibility check and decided to scroll. The pre-lift never gets a chance to fire in time.

**Fix.** Convert every interactive element in the input bar — textarea, send, attach, emoji, anything tappable — from `onClick` to `onMouseDown`. The real action handler can stay on `onClick`; only the pre-lift trigger needs to move.

```tsx
// wrong
<textarea onClick={handlePreLift} />

// right
<textarea
  onMouseDown={(e) => {
    triggerPreLift();
    e.currentTarget.focus({ preventScroll: true });
    e.preventDefault();
  }}
/>
```

## 2. Sticky header colliding with sticky status panel

**Symptom.** One of them disappears under the other when you scroll. The fixed input bar sits in unexpected places.

**Cause.** Two `position: sticky; top: 0` elements stack at the same anchor. Whichever paints later wins; the other disappears.

**Fix.** Don't use `position: sticky` for layout chrome. The header and status panel are normal flex children of the app container. The app container itself is a fixed-height flex column, and only `<main>` scrolls. Fixed-position chrome stays visible because the rest never moves.

## 3. Forgetting `touch-action: none` on the header

**Symptom.** Pulling on the header (with the keyboard open) drags the input bar with the layout. Releasing snaps the bar back, but the drag itself is visible and ugly.

**Cause.** iOS rubber-band scrolling treats any touch target as a scroll candidate. Even with `overflow: hidden` on `html, body`, dragging on a non-scrollable element pulls the layout viewport, and `position: fixed` elements drift with the layout viewport on iOS.

**Fix.** Add `touch-action: none` to every non-scrollable chrome element — header, status bar, fixed banner, anything outside `<main>`. This tells iOS the element is not a scroll target.

```tsx
<header style={{ touchAction: "none" }}>...</header>
```

## 4. Document scroll instead of `<main>` scroll

**Symptom.** The input bar drifts up the screen as you scroll the page. When you stop scrolling, it snaps back. Repeats every time.

**Cause.** `position: fixed` on iOS Safari is anchored to the layout viewport, not the visual viewport. When the document scrolls (`window.scrollY > 0`), the layout viewport stays put but iOS's behavior is inconsistent — fixed elements sometimes drift with the page during the scroll, then jump back when momentum ends.

**Fix.** Make the page itself non-scrollable. `html, body, #root { overflow: hidden }`. Put scrollable content in `<main>` with its own `overflow-y: auto`. `window.scrollY` then stays at 0, the layout viewport stays still, and the fixed input bar never drifts.

The scroll lock hook becomes a safety net rather than the main mechanism.

## 5. Pre-lift without the keyboard-visible gate

**Symptom.** Tapping the Send or Attach button while the keyboard is closed lifts the input bar to a phantom keyboard position. The bar floats in the middle of the screen with nothing under it.

**Cause.** `triggerPreLift()` checks "do we have a saved height?" and applies it. Once the keyboard has been opened once, `savedHeight.current > 0` is true forever, so any subsequent button tap lifts the bar.

**Fix.** Gate the trigger on `isKeyboardVisible`:

```ts
const triggerPreLift = () => {
  if (
    hasOpenedOnce.current &&
    savedHeight.current > 0 &&
    isVisibleRef.current   // gate
  ) {
    setKeyboardHeight(savedHeight.current);
  }
};
```

The gate must be a ref (not a state read), because the trigger is captured by `onMouseDown` handlers that may have closed over an older render's state. See [ARCHITECTURE.md → Refs vs. state](ARCHITECTURE.md#refs-vs-state-in-triggerprelift).

## 6. No orientation reset

**Symptom.** Rotate from portrait to landscape and back. The input bar disappears, or appears in the wrong place. Toggling Fix off and on fixes it temporarily.

**Cause.** The saved keyboard height from portrait does not match the landscape layout. The hook applies a `translateY(-403px)` lift in landscape (where the entire viewport is only 393 px tall), pushing the bar above the screen.

**Fix.** Listen for `orientationchange` and reset the hook's state:

```ts
window.addEventListener("orientationchange", () => {
  pendingValue = 0;
  savedHeight.current = 0;
  hasOpenedOnce.current = false;
  isVisibleRef.current = false;
  setKeyboardHeight(0);
  setIsKeyboardVisible(false);
  setTimeout(() => { baselineHeight = window.innerHeight; }, 200);
});
```

The 200 ms delay lets iOS finish the rotation animation before we capture the new baseline.

## 7. Body scroll prevention as a global lock

**Symptom.** Modals open with their inputs hidden behind the keyboard. Pull-to-refresh on lists is broken. Scroll position resets at random.

**Cause.** Locking `window.scroll` globally — by listening for `scroll` and always snapping back to 0 — breaks every other scrollable interaction. The original "body scroll = 0" approach was an early hack that escaped the original repo's README and stuck around.

**Fix.** The scroll lock is conditional and scoped. It runs only while the input bar's keyboard is visible. Outside that state, the page scrolls normally. See [`useScrollLock`](../demo/src/lib/useScrollLock.ts).

## 8. Reading state in `triggerPreLift` instead of refs

**Symptom.** Pre-lift fires sometimes but not always. Particularly: open the keyboard, close it, tap Send — the button thinks the keyboard is still open and lifts the bar.

**Cause.** `triggerPreLift` is captured by an `onMouseDown` handler at render time. If it reads `isKeyboardVisible` from `useState`, it sees whatever value was current at the render that produced the handler. Subsequent state updates do not propagate into the closure.

**Fix.** Mirror state into refs, and read refs inside the trigger:

```ts
const isVisibleRef = useRef(false);
// keep ref in sync wherever you call setIsKeyboardVisible
```

## 9. Hardcoded heights without re-measurement

**Symptom.** Works on the developer's iPhone, mysteriously breaks on a colleague's. Different iOS version, different model, slightly different chrome.

**Cause.** Older versions of this fix used a per-device whitelist (`[403, 456]`) and snapped each reading to the nearest. The whitelist values were measured for one specific device + layout combination and don't apply universally.

**Fix.** Use the stability filter (current implementation) — wait 80 ms for the reading to settle and accept whatever stable value iOS reports. No per-device configuration needed. See [ARCHITECTURE.md → Stability filter vs. whitelist](ARCHITECTURE.md#stability-filter-vs-per-device-whitelist).

## 10. Treating the layout as someone else's problem

**Symptom.** Hooks installed correctly, `onMouseDown` everywhere, scroll lock active — and the bar still drifts during scroll, or the input is still hidden behind the keyboard intermittently.

**Cause.** The fix is not just hooks. The page layout has to make the document scroll impossible (`overflow: hidden` on `html, body, #root`), use `<main>` as the only scrollable region, and apply `touch-action: none` to non-scrollable chrome. Without that, the hooks fight the layout and lose.

**Fix.** Adopt the full layout structure. See [ARCHITECTURE.md → Layout structure](ARCHITECTURE.md#layout-structure-as-part-of-the-fix).
