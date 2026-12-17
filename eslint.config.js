// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // Type stays on the scale (TYPE in src/ui/theme.ts). The streak's one big number and the shared quote picture's mark
    // are drawings, and covers size their own titles.
    files: ['src/**/*.tsx'],
    rules: {
      'no-restricted-syntax': [
        'warn',
        {
          selector: 'Property[key.name="fontSize"] > Literal[raw!=/^(11\\.5|13|14|15|16|18|20|23|27|32|40|48|56|104|150)$/]',
          message: 'A size off the type scale: use a role (T v="…") or one of its steps (src/ui/theme.ts).',
        },
      ],
    },
  },
  {
    ignores: ['dist/*', 'supabase/*', 'vendor/*', 'src/reader/page.ts'],
  },
]);
