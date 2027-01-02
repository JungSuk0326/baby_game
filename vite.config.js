import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const page = (name) => fileURLToPath(new URL(name, import.meta.url));

// two pages: the game, and the model viewer
export default defineConfig({
  build: {
    rollupOptions: { input: { main: page('./index.html'), viewer: page('./viewer.html') } },
  },
});
