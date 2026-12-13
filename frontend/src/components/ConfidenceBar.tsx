import clsx from "clsx";

export function tone(value: number) {
  return value >= 85 ? "high" : value >= 60 ? "medium" : "low";
}

export default function ConfidenceBar({ value, label }: { value: number; label?: string }) {
  const t = tone(value);
  return (
    <div>
      {label && (
        <div className="mb-1 flex justify-between text-xs">
          <span className="text-ink-soft">{label}</span>
          <span className="font-mono text-ink">{value.toFixed(1)}%</span>
        </div>
      )}
      <div className="h-1.5 overflow-hidden rounded-full bg-ink/[0.07]">
        <div
          className={clsx("h-full rounded-full", t === "high" && "bg-ok", t === "medium" && "bg-signal-deep", t === "low" && "bg-bad")}
          style={{ width: `${Math.min(100, Math.max(2, value))}%` }}
        />
      </div>
    </div>
  );
}
