export const pred: Float64Array[],
  ref: Float64Array[],
  residual: Float64Array[],
  center: number;
export const model: { m: number; w: Array<ArrayLike<number>>; c: number[] };
export function trainer(): (j: number, i: number) => Float64Array;
export function network(): Float64Array[];
export function rms(v: Float64Array | number[]): number;
export function mirror(i: number): number;
export function xy(i: number): [number, number];
export function allowed(i: number): boolean;
export function gap(i: number, t: number): number;
export function suggest(t: number): number;
