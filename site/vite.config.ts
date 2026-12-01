import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: mode === 'development' ? '/' : process.env.VITE_BASE_PATH || '/zcode-model-tests/',
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
}));
