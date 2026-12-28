import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  // Le corpus des moteurs historiques est contrôlé via tsc et les tests métier.
  globalIgnores(['dist','release','src/lib/wedding/**','src/agentic/engine/**']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
  },
  { files:['src/settings.tsx'],rules:{'react-refresh/only-export-components':'off'} },
  // Le rechargement à chaud de ces composants peut recharger aussi leurs
  // consommateurs : les hooks et helpers associés restent à côté de leur vue.
  {
    files: ['src/capsules/*.tsx','src/wedding/{Projection,DayDial}.tsx'],
    rules: { 'react-refresh/only-export-components':['error',{
      allowConstantExport:true,
      allowExportNames:['groups','illustration','initials','useCircuit','inletPath','useConnections','usePersonal','useStrata','useDay','useDayPath','reception'],
    }] },
  },
])
