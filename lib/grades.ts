export type WeightedValue = { value: number; weight: number };
export function average(values: WeightedValue[]): number | null {
  if (!values.length) return null;
  const weight = values.reduce((sum, row) => sum + row.weight, 0);
  if (!Number.isFinite(weight) || weight <= 0 || values.some(row => !Number.isFinite(row.value) || !Number.isFinite(row.weight) || row.weight <= 0)) return null;
  const result = values.reduce((sum, row) => sum + row.value * row.weight, 0) / weight;
  return Number.isFinite(result) ? result : null;
}
export function pointsGrade(points: number, maximum: number, low = 1, high = 6, fullAt = 100): number | null {
  if (![points, maximum, low, high, fullAt].every(Number.isFinite) || maximum <= 0 || points < 0 || points > maximum || fullAt <= 0 || fullAt > 100 || low === high) return null;
  const result = low + (high - low) * Math.min(1, points / (maximum * fullAt / 100));
  return Number.isFinite(result) ? result : null;
}
export function requiredGrade(values: WeightedValue[], target: number, nextWeight: number): number | null {
  if (!Number.isFinite(target) || !Number.isFinite(nextWeight) || nextWeight <= 0 || (values.length && average(values) === null)) return null;
  const weight = values.reduce((sum, row) => sum + row.weight, 0);
  const result = (target * (weight + nextWeight) - values.reduce((sum, row) => sum + row.value * row.weight, 0)) / nextWeight;
  return Number.isFinite(result) ? result : null;
}
export function formatGrade(value: number | null, decimals = 2): string {
  return value === null ? '—' : value.toLocaleString('de-CH', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}
