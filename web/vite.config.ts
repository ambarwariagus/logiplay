import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Relative base works at both / and /<repo>/ (GitHub Pages project sites).
  base: './',
  plugins: [react()],
});