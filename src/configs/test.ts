import type { OptionsFiles, OptionsIsInEditor, OptionsOverrides, TypedFlatConfigItem } from '../types';
import { GLOB_TESTS } from '../globs';
import { interopDefault } from '../utils';

export async function test(
  options: OptionsFiles & OptionsIsInEditor & OptionsOverrides = {},
): Promise<TypedFlatConfigItem[]> {
  const {
    files = GLOB_TESTS,
    isInEditor = false,
    overrides = {},
  } = options;

  const pluginVitest = await interopDefault(import('@vitest/eslint-plugin'));

  return [
    {
      name: 'eienjs/test/setup',
      plugins: {
        test: pluginVitest,
      },
    },
    {
      files,
      name: 'eienjs/test/rules',
      rules: {
        '@typescript-eslint/explicit-function-return-type': 'off',
        'antfu/no-top-level-await': 'off',
        'n/prefer-global/process': 'off',
        'no-unused-expressions': 'off',
        'test/consistent-test-it': ['error', { fn: 'test', withinDescribe: 'test' }],
        'test/no-focused-tests': [
          isInEditor ? 'warn' : 'error',
          { fixable: false },
        ],
        'test/no-identical-title': 'error',
        'test/no-import-node-test': 'error',
        'test/prefer-hooks-in-order': 'error',
        'test/prefer-lowercase-title': 'error',
        'unicorn/no-top-level-side-effects': 'off',
        ...overrides,
      },
    },
  ];
}
