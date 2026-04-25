import { useRef, useState, type MouseEvent } from "react";
import { Paperclip, Smile, Send } from "lucide-react";
import { useKeyboardHeight, useScrollLock } from "../../lib";

// Fix ON — onMouseDown on every interactive element (fires BEFORE focus,
// the pre-lift moment) + textarea calls focus({ preventScroll: true }).
// Pre-lift only acts while the keyboard is currently visible.
export function InputBarWithFix() {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { keyboardHeight, isKeyboardVisible, triggerPreLift } =
    useKeyboardHeight();
  useScrollLock(isKeyboardVisible);

  const handlePreLift = triggerPreLift;

  const handleTextareaMouseDown = (e: MouseEvent<HTMLTextAreaElement>) => {
    handlePreLift();
    e.currentTarget.focus({ preventScroll: true });
    e.preventDefault();
  };

  return (
    <div
      className="fixed bottom-0 left-1/2 z-20 w-[min(92vw,640px)] -translate-x-1/2 pb-2"
      style={{
        transform:
          keyboardHeight > 0 ? `translateY(-${keyboardHeight}px)` : "none",
        willChange: "transform",
      }}
    >
      <div className="flex items-end gap-2 rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] p-2 shadow-md shadow-black/5">
        <button
          type="button"
          onMouseDown={handlePreLift}
          onClick={() => {}}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--color-text-dim)] transition-colors hover:bg-[var(--color-surface-2)]"
          aria-label="Attach"
        >
          <Paperclip size={18} />
        </button>

        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onMouseDown={handleTextareaMouseDown}
          rows={1}
          placeholder="Fix ON — type to test…"
          className="max-h-32 flex-1 resize-none bg-transparent px-2 py-2 text-base text-[var(--color-text)] placeholder:text-[var(--color-text-dim)] focus:outline-none"
        />

        <button
          type="button"
          onMouseDown={handlePreLift}
          onClick={() => {}}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--color-text-dim)] transition-colors hover:bg-[var(--color-surface-2)]"
          aria-label="Emoji"
        >
          <Smile size={18} />
        </button>

        <button
          type="button"
          onMouseDown={handlePreLift}
          onClick={() => setValue("")}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-accent)] text-white transition-opacity disabled:opacity-40"
          disabled={value.trim().length === 0}
          aria-label="Send"
        >
          <Send size={16} />
        </button>
      </div>
    </div>
  );
}
