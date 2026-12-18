// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt(
  {
    // `Logo` is a legitimate single-word brand component.
    files: ['**/components/Logo.vue'],
    rules: {
      'vue/multi-word-component-names': 'off'
    }
  },
  {
    // Grandfather the pre-existing `any` in these files (flexible config maps /
    // loosely-typed REST payloads). The rule stays 'error' everywhere else, so
    // new code cannot silently introduce `any`. Trim this list as files get typed.
    files: [
      '**/pages/install.client.vue',
      '**/shared/types/base.d.ts'
    ],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off'
    }
  }
)
