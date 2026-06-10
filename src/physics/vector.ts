export type Vec3 = [number, number, number];

export const vec = (x = 0, y = 0, z = 0): Vec3 => [x, y, z];

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
];

export const magnitudeSquared = (a: Vec3): number => dot(a, a);
export const magnitude = (a: Vec3): number => Math.sqrt(magnitudeSquared(a));

export const normalize = (a: Vec3): Vec3 => {
  const mag = magnitude(a);
  return mag === 0 ? [0, 0, 0] : scale(a, 1 / mag);
};

export const distance = (a: Vec3, b: Vec3): number => magnitude(sub(a, b));

export const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t
];

export const project = (a: Vec3, onto: Vec3): Vec3 => {
  const denom = magnitudeSquared(onto);
  return denom === 0 ? [0, 0, 0] : scale(onto, dot(a, onto) / denom);
};

export const clampMagnitude = (a: Vec3, maxMagnitude: number): Vec3 => {
  const mag = magnitude(a);
  return mag > maxMagnitude && mag > 0 ? scale(a, maxMagnitude / mag) : a;
};

export const formatVector = (a: Vec3, precision = 2): string =>
  `[${a.map((component) => component.toExponential(precision)).join(", ")}]`;
