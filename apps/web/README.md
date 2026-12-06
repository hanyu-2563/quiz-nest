# React + TypeScript + Vite

QuizNest Web uses React, TypeScript, and Vite. Run `pnpm dev` from the workspace root to start the app with hot module replacement.

- The practice workspace supports filtered sessions, random question counts, mistake review, favorites-only practice, and per-question notes.
- Learning data stays in browser localStorage. A full backup includes progress, favorites, and notes. A [question-bank export](public/JSON_FORMAT.md) contains only the bank and its questions. See the [project README](../../README.md) for the full feature overview.

## React Compiler

QuizNest uses `@vitejs/plugin-react` with its default React transform. React Compiler is currently disabled. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

Run `pnpm lint` from the workspace root to check the Web app. The [current configuration](eslint.config.js) enables the recommended JavaScript, TypeScript, React Hooks, and Vite Fast Refresh rules. To extend it with type-aware checks:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```
