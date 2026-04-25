import { useEffect } from "react";

// Conditional scroll-lock safety net for the input bar.
// While the keyboard is open, Safari can still trigger a document scroll
// when the keyboard mode switches (text ↔ emoji), because there is no
// onMouseDown moment for us to pre-lift on. This listener detects the
// document moving away from scrollY: 0 and snaps it back, so the input
// bar does not drift with the page.
// Outside of this state the page scrolls normally.
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;

    const preventScroll = () => {
      if (window.scrollY > 0) {
        window.scrollTo(0, 0);
      }
    };

    window.addEventListener("scroll", preventScroll);
    return () => {
      window.removeEventListener("scroll", preventScroll);
    };
  }, [active]);
}
