/// <reference types="vite/client" />

/** The size in bytes of every file in public/, by its path. Written by vite.config.ts. */
declare module 'virtual:sizes' {
  const sizes: Record<string, number>
  export default sizes
}
