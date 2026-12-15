/** Custom browser commands registered in vitest.config.ts. */
import 'vitest/browser';

declare module 'vitest/browser' {
  interface BrowserCommands {
    emulateMedia: (options: {
      colorScheme?: 'light' | 'dark' | null;
      forcedColors?: 'active' | 'none' | null;
    }) => Promise<void>;
  }
}
