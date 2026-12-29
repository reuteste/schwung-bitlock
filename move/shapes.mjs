/* Shapes written into the steps as locks: waves, ramps and random rows. No drawing and no messages in here. */
export const SHAPES = ["SINE", "TRI", "RISE", "FALL", "SQUARE", "RANDOM"];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/* 0 to 1, always the same for the same numbers, so that the picture shows what will be written */
const thrown = (i, row) => { let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(row + 1, 0x85ebca6b); h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); h = Math.imul(h ^ h >>> 12, 0x297a2d39); return ((h ^ h >>> 15) >>> 0) / 4294967296; };
/* How high a shape stands on step x, 0 to 1. n: the steps until it begins again. It begins at its lowest point, FALL at its highest; ramps reach their
   end on the last step. shift moves it to the right; of RANDOM it is another throw. curve, -100 to 100, bends it down or up; of SQUARE it is the share that is high */
export function height(shape, x, n, shift = 0, curve = 0) {
    const name = SHAPES[shape], i = ((name === "RANDOM" ? x : x - shift) % n + n) % n, u = i / n;
    if (name === "SQUARE") return n > 1 && i >= n - clamp(Math.round(n * (.5 + curve / 200)), 1, n - 1) ? 1 : 0;
    const y = name === "SINE" ? (1 - Math.cos(u * Math.PI * 2)) / 2 : name === "TRI" ? 1 - Math.abs(1 - 2 * u) : name === "RANDOM" ? thrown(i, shift) : n < 2 ? 0 : i / (n - 1);
    return (name === "FALL" ? 1 - y : y) ** 2 ** (-curve / 40);
}
/* how far that is from the knob, -1 to 1. depth: -100 to 100. one: only to one side of the knob, else to both */
export const away = (y, depth, one) => (one ? y : 2 * y - 1) * depth / 100;
