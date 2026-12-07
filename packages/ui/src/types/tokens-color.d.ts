// Types for @gemsforge/tokens/color (plain ES module in the tokens package, scripts/color.mjs).
declare module '@gemsforge/tokens/color' {
  /** [r, g, b, a] from #rgb, #rrggbb or #rrggbbaa; throws on anything else. */
  export function parseHex(hex: string): [number, number, number, number];
  export function luminance(hex: string): number;
  /** WCAG contrast ratio between two colours, 1 to 21. */
  export function contrast(a: string, b: string): number;
}
