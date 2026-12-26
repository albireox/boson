/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: colormaps.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

export type Rgb = [red: number, green: number, blue: number];

/** The positions at which the intensity of a colour changes, and its value in each. */
type Curve = [position: number, intensity: number][];

const LINEAR: Curve = [
  [0, 0],
  [1, 1],
];
const NONE: Curve = [[0, 0]];

/** The curves for red, green, and blue. */
type Colormap = [Curve, Curve, Curve];

/** Colours at the same distance, as RRGGBB. The others are interpolated. */
function parseColors(text: string): Colormap {
  const colors = text.match(/.{6}/g) ?? [];
  const getCurve = (channel: number): Curve =>
    colors.map((color, i) => [
      i / (colors.length - 1),
      parseInt(color.slice(channel * 2, channel * 2 + 2), 16) / 255,
    ]);
  return [getCurve(0), getCurve(1), getCurve(2)];
}

// heat and cool are those of DS9. viridis and magma are from matplotlib, reduced from 256
// to 52 colours. The difference with the originals is less than 1 in 255.
const COLORMAP_CURVES = {
  grey: [LINEAR, LINEAR, LINEAR],
  heat: [
    [
      [0, 0],
      [0.34, 1],
      [1, 1],
    ],
    LINEAR,
    [
      [0, 0],
      [0.65, 0],
      [0.98, 1],
      [1, 1],
    ],
  ],
  cool: [
    [
      [0, 0],
      [0.29, 0],
      [0.76, 0.1],
      [1, 1],
    ],
    [
      [0, 0],
      [0.22, 0],
      [0.96, 1],
      [1, 1],
    ],
    [
      [0, 0],
      [0.53, 1],
      [1, 1],
    ],
  ],
  viridis: parseColors(
    '44015446085c471063481769481d6f482475472a7a46307e453781433d844142873f48893d4e8a3a538b38598c355e8d33638d31688e2e6d8e2c718e2a768e297b8e27808e25848e23898e218e8d20928c1f978b1e9c891fa18821a58524aa8328ae802eb37c35b7793dbc7446c06f50c46a5ac86465cb5e70cf577cd25089d54895d840a2da37b0dd2fbddf26cae11fd8e219e5e419f1e51dfde725'
  ),
  magma: parseColors(
    '00000402020b0504160907200e0b2b140e361a104221114e29115a311165390f6e420f754a107952137c5a167e6219806a1c81721f81792282812581892881912b81992d80a1307eaa337db2357bba3878c23b75ca3e72d2426fd9466be04c67e75263ec5860f1605df4695cf7725cf97b5dfb8560fc8e64fd9869fea16efeaa74feb47bfebd82fec68afecf92fed89afde2a3fdebacfcf4b6fcfdbf'
  ),
  red: [LINEAR, NONE, NONE],
  green: [NONE, LINEAR, NONE],
  blue: [NONE, NONE, LINEAR],
} satisfies Record<string, Colormap>;

export type ColormapName = keyof typeof COLORMAP_CURVES;

export const COLORMAPS = Object.keys(COLORMAP_CURVES) as ColormapName[];

function interpolate(curve: Curve, position: number) {
  const next = curve.findIndex(([x]) => x > position);
  if (next === -1) return curve[curve.length - 1][1];
  if (next === 0) return curve[0][1];
  const [x0, y0] = curve[next - 1];
  const [x1, y1] = curve[next];
  return y0 + ((position - x0) / (x1 - x0)) * (y1 - y0);
}

/** The colour, from 0 to 255, for a position between 0 and 1. */
export function getColor(name: ColormapName, position: number) {
  return COLORMAP_CURVES[name].map((curve: Curve) =>
    Math.round(interpolate(curve, position) * 255)
  ) as Rgb;
}
