import { useState } from "react";
import { FixToggle } from "./components/FixToggle/FixToggle";
import { ChatArea } from "./components/ChatArea/ChatArea";
import { InputBar } from "./components/InputBar/InputBar";
import { StatusPanel } from "./components/StatusPanel/StatusPanel";
import { SocialLinks } from "./components/SocialLinks/SocialLinks";

export default function App() {
  const [fixEnabled, setFixEnabled] = useState(false);

  return (
    <div
      className="relative flex h-[100dvh] flex-col overflow-hidden"
      style={{ paddingTop: "env(safe-area-inset-top)" }}
    >
      <header
        className="z-10 flex items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3"
        style={{ touchAction: "none" }}
      >
        <div>
          <div className="text-sm font-semibold text-[var(--color-text)]">
            iOS PWA Keyboard Fix
          </div>
          <div className="text-xs text-[var(--color-text-dim)]">
            Live demo — toggle to compare
          </div>
        </div>
        <div className="flex items-center gap-2">
          <FixToggle enabled={fixEnabled} onToggle={setFixEnabled} />
          <SocialLinks />
        </div>
      </header>

      <div
        className="border-b border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3"
        style={{ touchAction: "none" }}
      >
        <div className="mx-auto w-[min(92vw,640px)]">
          <StatusPanel fixEnabled={fixEnabled} />
        </div>
      </div>

      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-32">
        <ChatArea />
      </main>

      <InputBar fixEnabled={fixEnabled} />
    </div>
  );
}
