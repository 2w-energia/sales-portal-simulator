/**
 * Input preparation: expand scalar dp/dfp to arrays of size N.
 * @see docs/ENGINE-PERFORMANCE.md §4
 */

export function expandToArray(value: number | number[], N: number): number[] {
  if (Array.isArray(value)) {
    if (value.length === N) return value;
    const out = new Array<number>(N);
    for (let m = 0; m < N; m++) out[m] = value[m] ?? value[value.length - 1] ?? 0;
    return out;
  }
  const out = new Array<number>(N);
  for (let m = 0; m < N; m++) out[m] = value;
  return out;
}
