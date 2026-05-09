import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { crx } from '@crxjs/vite-plugin'
import manifestDev from './manifest.json'

// Production manifest removes the localhost CSP entry
const manifestProd = {
  ...manifestDev,
  content_security_policy: {
    extension_pages: "script-src 'self'; object-src 'self'",
  },
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const isDev = mode === 'development'
  return {
    plugins: [react(), crx({ manifest: isDev ? manifestDev : manifestProd })],
    define: {
      __SUPABASE_URL__: JSON.stringify(env.VITE_SUPABASE_URL ?? ''),
      __SUPABASE_ANON_KEY__: JSON.stringify(env.VITE_SUPABASE_ANON_KEY ?? ''),
      __FIRMLY_BASE_URL__: JSON.stringify(env.VITE_FIRMLY_BASE_URL ?? 'https://firmly.so'),
    },
  }
})
