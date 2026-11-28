// opentype.js ships no types; this covers the little the card renderer uses.
declare module 'opentype.js' {
  export interface RenderOptions {
    kerning?: boolean;
    letterSpacing?: number;
  }
  export interface Path {
    toPathData(decimalPlaces?: number): string;
  }
  export interface Font {
    getAdvanceWidth(text: string, fontSize: number, options?: RenderOptions): number;
    getPath(text: string, x: number, y: number, fontSize: number, options?: RenderOptions): Path;
  }
  export function parse(buffer: ArrayBuffer): Font;
  const opentype: { parse: typeof parse };
  export default opentype;
}
