// Types for subset-font (it ships none), as web/vite.config.ts uses it to cut the icon font down.
declare module 'subset-font' {
  /** [font] with only the glyphs for the characters in [text], in [targetFormat]. */
  export default function subsetFont(font: Buffer | Uint8Array, text: string, options?: { targetFormat?: 'sfnt' | 'woff' | 'woff2' | 'truetype' }): Promise<Buffer>;
}
