/** Vite `?raw` imports resolve to the file's text (used for axe-core). */
declare module '*?raw' {
  const source: string;
  export default source;
}
