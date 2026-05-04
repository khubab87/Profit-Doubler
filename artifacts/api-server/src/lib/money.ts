export function n(value: string | number | null | undefined): number {
  if (value == null) return 0;
  const num = typeof value === "string" ? Number(value) : value;
  return Number.isFinite(num) ? num : 0;
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function toMoneyString(value: number): string {
  return round2(value).toFixed(2);
}
