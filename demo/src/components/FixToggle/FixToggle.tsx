import { Zap, ZapOff } from "lucide-react";

type Props = {
  enabled: boolean;
  onToggle: (next: boolean) => void;
};

export function FixToggle({ enabled, onToggle }: Props) {
  return (
    <button
      type="button"
      onClick={() => onToggle(!enabled)}
      className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
        enabled
          ? "border-[var(--color-accent)] bg-[var(--color-accent-bg)] text-[var(--color-accent)]"
          : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-dim)]"
      }`}
      aria-pressed={enabled}
    >
      {enabled ? <Zap size={16} /> : <ZapOff size={16} />}
      Fix: {enabled ? "ON" : "OFF"}
    </button>
  );
}
