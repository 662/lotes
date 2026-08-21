import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      // Shared component modules intentionally export variants and hooks next to
      // their components; Vite can still refresh these modules safely.
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
      // These client hooks initialize browser-derived state when an effect
      // subscribes. This is deliberate and cannot run during SSR.
      'react-hooks/set-state-in-effect': 'off',
    },
  },
])
