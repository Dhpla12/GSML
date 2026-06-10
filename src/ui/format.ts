export const formatNumber = (value: number | undefined, unit = "", precision = 3): string => {
  if (value === undefined || Number.isNaN(value)) return "n/a";
  const abs = Math.abs(value);
  const formatted =
    abs >= 1e6 || (abs > 0 && abs < 0.01)
      ? value.toExponential(precision)
      : value.toLocaleString(undefined, { maximumFractionDigits: precision });
  return `${formatted}${unit ? ` ${unit}` : ""}`;
};

export const secondsToHuman = (seconds: number | undefined): string => {
  if (seconds === undefined || Number.isNaN(seconds)) return "n/a";
  if (seconds < 3_600) return `${(seconds / 60).toFixed(1)} min`;
  if (seconds < 86_400) return `${(seconds / 3_600).toFixed(2)} hr`;
  return `${(seconds / 86_400).toFixed(2)} d`;
};

export const percent = (value: number | undefined, precision = 2): string => {
  if (value === undefined || Number.isNaN(value)) return "n/a";
  return `${(value * 100).toFixed(precision)}%`;
};
