import type { HTMLAttributes, ReactNode } from "react";

export const DARK_HEX_TOKENS = {
  bg: "#0D1724",
  card: "#132131",
  surface: "#1A2B3D",
  border: "#2A3D52",
  muted: "#B2BFCB",
  text: "#EDF2F4",
  purple: "#7BB5B2",
  cyan: "#93B8D8",
  green: "#A6C4A7",
  amber: "#D8BA8A",
  red: "#EF8A87",
  pink: "#C7A9B6",
  indigo: "#9BB8D6",
  blue: "#96B4D9",
  teal: "#7DBDB6",
} as const;

export const LIGHT_HEX_TOKENS = {
  bg: "#F5F7FA",
  card: "#FFFFFF",
  surface: "#F1F5F9",
  border: "#CBD5E1",
  muted: "#475569",
  text: "#0F172A",
  purple: "#285E5B",
  cyan: "#1D4E78",
  green: "#1F6B43",
  amber: "#8A5300",
  red: "#B42318",
  pink: "#7D3E62",
  indigo: "#305582",
  blue: "#1E4B85",
  teal: "#1D645D",
} as const;

export const C = {
  bg: "var(--crackit-bg, #0D1724)",
  card: "var(--crackit-card, #132131)",
  surface: "var(--crackit-surface, #1A2B3D)",
  border: "var(--crackit-border, #2A3D52)",
  muted: "var(--crackit-muted, #B2BFCB)",
  text: "var(--crackit-text, #EDF2F4)",
  purple: "var(--crackit-purple, #7BB5B2)",
  cyan: "var(--crackit-cyan, #93B8D8)",
  green: "var(--crackit-green, #A6C4A7)",
  amber: "var(--crackit-amber, #D8BA8A)",
  pink: "var(--crackit-pink, #C7A9B6)",
  red: "var(--crackit-red, #EF8A87)",
  indigo: "var(--crackit-indigo, #9BB8D6)",
  blue: "var(--crackit-blue, #96B4D9)",
  teal: "var(--crackit-teal, #7DBDB6)",
  grad: "var(--crackit-grad, linear-gradient(135deg, #2C5570 0%, #386F6A 100%))",
  gradSubtle: "var(--crackit-grad-subtle, linear-gradient(135deg, rgba(123,181,178,.15) 0%, rgba(44,85,112,.16) 100%))",
};

export function withAlpha(color: string, hexAlpha: string): string {
  if (color.startsWith("#")) {
    return `${color}${hexAlpha}`;
  }
  const pct = Math.max(4, Math.min(95, Math.round((parseInt(hexAlpha, 16) / 255) * 100)));
  return `color-mix(in srgb, ${color} ${pct}%, transparent)`;
}

export const Grad = ({ children }: { children: ReactNode }) => (
  <span style={{ backgroundImage: C.grad, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>
    {children}
  </span>
);

export const Card = ({
  children,
  className = "",
  style = {},
  onClick,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) => (
  <div
    className={`crackit-card-enter ${className}`}
    onClick={onClick}
    style={{
      background: C.card,
      border: `1px solid ${C.border}`,
      borderRadius: 12,
      boxShadow: "0 12px 30px rgba(3, 12, 22, .14)",
      ...style,
    }}
    {...rest}
  >
    {children}
  </div>
);

interface ChartTipPayloadItem {
  color?: string;
  name?: string;
  value?: string | number;
}

export const ChartTip = ({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: ChartTipPayloadItem[];
  label?: string;
}) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl px-3 py-2 text-xs" style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }}>
      {label && <div className="font-semibold text-white mb-1">{label}</div>}
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color || C.cyan }}>
          {p.name}: {p.value}
        </div>
      ))}
    </div>
  );
};

export const Pill = ({ label, color }: { label: string; color: string }) => (
  <span
    className="px-2.5 py-1 rounded-lg text-xs font-medium"
    style={{ background: withAlpha(color, "1F"), color, border: `1px solid ${withAlpha(color, "4D")}` }}
  >
    {label}
  </span>
);

export const SecHead = ({
  icon,
  title,
  sub,
  action,
}: {
  icon: ReactNode;
  title: string;
  sub?: string;
  action?: ReactNode;
}) => (
  <div className="flex items-start justify-between gap-3 mb-5">
    <div className="flex items-start gap-3 min-w-0">
      <div
        className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ background: withAlpha(C.purple, "21"), color: C.purple }}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-sm font-bold text-white">{title}</div>
        {sub && (
          <div className="text-xs mt-0.5" style={{ color: C.muted }}>
            {sub}
          </div>
        )}
      </div>
    </div>
    {action}
  </div>
);

export function ToggleSwitch({
  on,
  onToggle,
  ariaLabel = "Toggle setting",
}: {
  on: boolean;
  onToggle: () => void;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={ariaLabel}
      onClick={onToggle}
      className="relative inline-flex items-center rounded-full flex-shrink-0 transition-all duration-200"
      style={{ width: 44, height: 24, background: on ? C.purple : C.border, border: "none", padding: 0 }}
    >
      <div
        className="absolute rounded-full transition-all duration-200"
        style={{ width: 18, height: 18, background: "#fff", left: on ? 22 : 4, boxShadow: "0 1px 4px rgba(0,0,0,.35)" }}
      />
    </button>
  );
}
