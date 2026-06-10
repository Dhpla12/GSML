import { Info } from "lucide-react";
import type { ReactNode } from "react";

interface TooltipProps {
  text: string;
  children?: ReactNode;
}

export function Tooltip({ text, children }: TooltipProps) {
  return (
    <span className="tooltip-wrap">
      {children ?? <Info size={14} aria-hidden="true" />}
      <span className="tooltip-bubble">{text}</span>
    </span>
  );
}

export function LabelWithTooltip({ label, tooltip }: { label: string; tooltip: string }) {
  return (
    <span className="label-tooltip">
      {label}
      <Tooltip text={tooltip} />
    </span>
  );
}
