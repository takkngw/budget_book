import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    // ExcelJS relies on 'global' and 'Buffer' which are Node.js globals
    // In browser environment (Vite), we need to polyfill them or define them.
    // However, simplest way for 'Buffer' in Vite is often using a polyfill via alias or inject.
    // For now, let's try simple define.
    'global': {}, // Needed for some libraries
  },
  resolve: {
    alias: {
      buffer: 'buffer',
    },
  },
  optimizeDeps: {
    esbuildOptions: {
      // Node.js global to browser globalThis
      define: {
        global: 'globalThis'
      }
    }
  }
})
