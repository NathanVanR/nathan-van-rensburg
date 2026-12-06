import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base: the same build works at natevr.net/teleprompter/ and on a local preview.
export default defineConfig({
  base: './',
  plugins: [react()]
});
