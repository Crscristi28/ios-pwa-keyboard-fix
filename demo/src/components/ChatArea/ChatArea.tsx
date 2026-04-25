type Section = {
  id: number;
  kind: "h" | "p" | "code";
  text: string;
};

const SECTIONS: Section[] = [
  {
    id: 1,
    kind: "h",
    text: "iOS PWA Keyboard Fix",
  },
  {
    id: 2,
    kind: "p",
    text: "A live walkthrough of what the fix does, how to test it, and how the underlying mechanism works on iOS Safari and PWAs. Tap the input bar below at any time — the live state panel above tracks viewport metrics in real time.",
  },
  {
    id: 3,
    kind: "h",
    text: "What the fix solves",
  },
  {
    id: 4,
    kind: "p",
    text: "On iOS Safari and PWAs, tapping a textarea triggers two failure modes. Either the page jumps as Safari predictively scrolls the document to keep the input visible, or Safari does not scroll at all and the input bar stays hidden behind the keyboard. Both behaviors are unpredictable across iOS versions, contexts, and individual taps.",
  },
  {
    id: 5,
    kind: "p",
    text: "Toggle the switch in the header to compare. Fix OFF demonstrates the broken default behavior. Fix ON applies the conditional pre-lift technique.",
  },
  {
    id: 6,
    kind: "h",
    text: "How pre-lift works",
  },
  {
    id: 7,
    kind: "p",
    text: "Safari evaluates whether the textarea is visible BEFORE the keyboard finishes opening. If it decides the textarea is hidden, it scrolls the document — and that decision happens during the native focus event. We block this by lifting the input bar to the keyboard's known height before focus fires, using onMouseDown (which dispatches before focus).",
  },
  {
    id: 8,
    kind: "code",
    text: "<textarea\n  onMouseDown={(e) => {\n    triggerPreLift();\n    e.currentTarget.focus({ preventScroll: true });\n  }}\n/>",
  },
  {
    id: 9,
    kind: "p",
    text: "Every interactive element in the bar — textarea, attach, emoji, send — uses onMouseDown. onClick fires AFTER focus, which is too late to prevent the scroll prediction.",
  },
  {
    id: 10,
    kind: "h",
    text: "Measuring keyboard height",
  },
  {
    id: 11,
    kind: "p",
    text: "useKeyboardHeight observes window.visualViewport.resize. iOS reports values that drift slightly during transitions — opening, switching text ↔ emoji, brief mid-frame artifacts during scroll. The hook waits for the value to stay constant for 80ms before committing, which filters that chaos out without a per-device list of expected heights.",
  },
  {
    id: 12,
    kind: "h",
    text: "Layout structure matters",
  },
  {
    id: 13,
    kind: "p",
    text: "The fix is not just hooks — it depends on the page layout. html, body and #root are set to overflow: hidden. The app container is a fixed-height flex column. The chat scrolls inside <main>, never on window. The input bar is position: fixed; bottom: 0. Without this hierarchy, document scroll keeps fighting the lift.",
  },
  {
    id: 14,
    kind: "code",
    text: "html, body, #root { height: 100%; overflow: hidden }\n.app { height: 100dvh; display: flex; flex-direction: column }\n.main { flex: 1; min-height: 0; overflow-y: auto }\n.input-bar { position: fixed; bottom: 0 }",
  },
  {
    id: 15,
    kind: "p",
    text: "Non-scrollable elements like the header also need touch-action: none, otherwise iOS rubber-band scrolling drags the layout viewport and the fixed input bar with it.",
  },
  {
    id: 16,
    kind: "h",
    text: "Scroll-lock safety net",
  },
  {
    id: 17,
    kind: "p",
    text: "Pre-lift covers taps in your DOM. It does NOT cover taps on the OS keyboard itself — the globe key that switches between text and emoji. Safari can still trigger a document scroll there. useScrollLock activates while the keyboard is visible and snaps window.scrollY back to 0, so the input bar does not drift on those switches.",
  },
  {
    id: 18,
    kind: "h",
    text: "Try it",
  },
  {
    id: 19,
    kind: "p",
    text: "Tap the textarea. Type a few characters. Switch between text and emoji keyboards using the globe key. Scroll this content while the keyboard is open. Tap the attach, emoji, and send buttons. Watch the live state panel — keyboardHeight updates and stays pinned while you scroll.",
  },
  {
    id: 20,
    kind: "p",
    text: "For the closest-to-real-world test, add this page to your home screen and launch it as a standalone PWA. The state panel will report pwa: yes once it is.",
  },
  {
    id: 21,
    kind: "h",
    text: "Source",
  },
  {
    id: 22,
    kind: "p",
    text: "All hooks live in demo/src/lib — useKeyboardHeight, useScrollLock, and device detection helpers. Each file is small and focused, meant to be read end-to-end. The InputBarWithFix component shows how the pieces fit together. There is no npm package; this is a reference implementation you read, understand, and adapt to your own app.",
  },
];

export function ChatArea() {
  return (
    <div className="mx-auto flex w-[min(92vw,640px)] flex-col gap-5 px-1 py-6">
      {SECTIONS.map((s) => {
        if (s.kind === "h") {
          return (
            <h2
              key={s.id}
              className="text-lg font-semibold text-[var(--color-text)] mt-2"
            >
              {s.text}
            </h2>
          );
        }
        if (s.kind === "code") {
          return (
            <pre
              key={s.id}
              className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-2)] px-4 py-3 text-xs leading-relaxed text-[var(--color-text)]"
            >
              <code>{s.text}</code>
            </pre>
          );
        }
        return (
          <p
            key={s.id}
            className="text-sm leading-relaxed text-[var(--color-text)]"
          >
            {s.text}
          </p>
        );
      })}
    </div>
  );
}
