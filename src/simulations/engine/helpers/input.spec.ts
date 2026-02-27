import { expandToArray } from './input';

describe('expandToArray', () => {
  it('expands scalar to array of size N with same value', () => {
    expect(expandToArray(10, 3)).toEqual([10, 10, 10]);
    expect(expandToArray(0, 5)).toEqual([0, 0, 0, 0, 0]);
  });

  it('returns same array when length equals N', () => {
    const arr = [1, 2, 3];
    expect(expandToArray(arr, 3)).toBe(arr);
    expect(expandToArray(arr, 3)).toEqual([1, 2, 3]);
  });

  it('expands or truncates array when length differs from N', () => {
    expect(expandToArray([1, 2, 3], 5)).toEqual([1, 2, 3, 3, 3]);
    expect(expandToArray([1, 2, 3, 4, 5], 3)).toEqual([1, 2, 3]);
  });

  it('handles empty array', () => {
    expect(expandToArray([], 3)).toEqual([0, 0, 0]);
  });
});
