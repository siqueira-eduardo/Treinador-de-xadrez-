// Testes do treinador. Ver "Testes" no README.
// - logica: regras e conteúdo, sem navegador
// - iphone / android: o app de verdade (build de produção) em tela de celular
// - safari: o motor do Safari (WebKit); roda no GitHub, porque precisa ser baixado
import { defineConfig, devices } from '@playwright/test'

const PORT = 4173
const onlyUnit = process.argv.includes('--project=logica') && !process.argv.some((a) => /--project=(iphone|android|safari)/.test(a))
const { defaultBrowserType: _webkit, ...iphone } = devices['iPhone 13']

export default defineConfig({
  testDir: 'tests',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 3,
  reporter: process.env.CI ? [['github'], ['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/`,
    // o service worker só entra no teste que cuida dele (offline.spec.ts)
    serviceWorkers: 'block',
    locale: 'pt-BR',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  webServer: onlyUnit
    ? undefined
    : { command: `node node_modules/vite/bin/vite.js preview --port ${PORT} --strictPort --bypass-lock`, url: `http://localhost:${PORT}/`, reuseExistingServer: !process.env.CI },
  projects: [
    { name: 'logica', testMatch: 'unit/**/*.spec.ts' },
    { name: 'iphone', testMatch: 'e2e/**/*.spec.ts', use: { ...iphone, browserName: 'chromium' } },
    { name: 'android', testMatch: 'e2e/celular.spec.ts', use: devices['Moto G4'] },
    { name: 'safari', testMatch: ['e2e/celular.spec.ts', 'e2e/desafios.spec.ts', 'e2e/aulas.spec.ts'], use: devices['iPhone 13'] },
  ],
})
