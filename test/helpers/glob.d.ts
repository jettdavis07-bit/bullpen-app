/** Vite's file globbing, as far as the tests use it. */
interface ImportMeta {
  glob<T = unknown>(pattern: string | string[], options: { eager: true }): Record<string, T>;
  glob<T = unknown>(pattern: string | string[]): Record<string, () => Promise<T>>;
}
