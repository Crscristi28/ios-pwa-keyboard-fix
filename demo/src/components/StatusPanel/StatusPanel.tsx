import { useEffect, useState } from "react";
import { isStandalonePWA, isTablet, needsVirtualKeyboard } from "../../lib";

type ViewportState = {
  innerHeight: number;
  visualViewportHeight: number;
  keyboardHeight: number;
  scrollY: number;
};

export function StatusPanel({ fixEnabled }: { fixEnabled: boolean }) {
  const [state, setState] = useState<ViewportState>(() => ({
    innerHeight: typeof window !== "undefined" ? window.innerHeight : 0,
    visualViewportHeight:
      typeof window !== "undefined" && window.visualViewport
        ? window.visualViewport.height
        : 0,
    keyboardHeight: 0,
    scrollY: 0,
  }));

  useEffect(() => {
    const update = () => {
      const vv = window.visualViewport;
      const vvh = vv ? vv.height : window.innerHeight;
      setState({
        innerHeight: window.innerHeight,
        visualViewportHeight: vvh,
        keyboardHeight: Math.max(0, window.innerHeight - vvh),
        scrollY: window.scrollY,
      });
    };

    update();
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);

    return () => {
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const keyboardOpen = state.keyboardHeight > 30;

  return (
    <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm">
      <div className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              fixEnabled ? "bg-[var(--color-accent)]" : "bg-[var(--color-text-dim)]"
            }`}
          />
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">
            live state
          </span>
        </div>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
            keyboardOpen
              ? "bg-[var(--color-accent-bg)] text-[var(--color-accent)]"
              : "bg-[var(--color-surface-2)] text-[var(--color-text-dim)]"
          }`}
        >
          {keyboardOpen ? "kb open" : "kb closed"}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-x-6 gap-y-1.5 px-4 py-3 font-mono text-xs sm:grid-cols-2">
        <Row label="fix" value={fixEnabled ? "on" : "off"} />
        <Row label="pwa" value={isStandalonePWA() ? "yes" : "no"} />
        <Row label="tablet" value={isTablet() ? "yes" : "no"} />
        <Row label="touch" value={needsVirtualKeyboard() ? "yes" : "no"} />
        <Row label="innerHeight" value={`${state.innerHeight}px`} />
        <Row
          label="vv.height"
          value={`${Math.round(state.visualViewportHeight)}px`}
        />
        <Row
          label="keyboard"
          value={`${Math.round(state.keyboardHeight)}px`}
          highlight={keyboardOpen}
        />
        <Row label="scrollY" value={`${Math.round(state.scrollY)}px`} />
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <span className="text-[var(--color-text-dim)]">{label}</span>
      <span
        className={
          highlight
            ? "font-semibold text-[var(--color-accent)]"
            : "text-[var(--color-text)]"
        }
      >
        {value}
      </span>
    </div>
  );
}
