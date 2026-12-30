import type { OptionsFormatters, StylisticConfig, TypedFlatConfigItem } from '../types';
import type { VendoredPrettierOptions, VendoredPrettierRuleOptions } from '../vendored/prettier_types';
import {
  GLOB_ASTRO,
  GLOB_ASTRO_TS,
  GLOB_CSS,
  GLOB_HTML,
  GLOB_LESS,
  GLOB_MARKDOWN,
  GLOB_MDX,
  GLOB_POSTCSS,
  GLOB_SCSS,
  GLOB_SVG,
  GLOB_XML,
} from '../globs';
import { ensurePackages, interopDefault, isPackageInScope, parserPlain } from '../utils';
import { StylisticConfigDefaults } from './stylistic';

function mergePrettierOptions(
  options: VendoredPrettierOptions,
  overrides: VendoredPrettierRuleOptions,
): VendoredPrettierRuleOptions {
  return {
    ...options,
    ...overrides,
    plugins: [
      ...(overrides.plugins ?? []),
      ...(options.plugins ?? []),
    ],
  };
}

function buildCssConfigs(prettierOptions: VendoredPrettierOptions): TypedFlatConfigItem[] {
  return ([
    [
      [GLOB_CSS, GLOB_POSTCSS],
      'css',
      'eienjs/formatter/css',
    ],
    [
      [GLOB_SCSS],
      'scss',
      'eienjs/formatter/scss',
    ],
    [
      [GLOB_LESS],
      'less',
      'eienjs/formatter/less',
    ],
  ] as const).map(([files, parser, name]) => ({
    files: [...files],
    languageOptions: {
      parser: parserPlain,
    },
    name,
    rules: {
      'format/prettier': [
        'error',
        mergePrettierOptions(prettierOptions, { parser }),
      ],
    },
  }));
}

function buildXmlLikeConfig(
  prettierOptions: VendoredPrettierOptions,
  prettierXmlOptions: VendoredPrettierOptions,
  files: string[],
  name: string,
): TypedFlatConfigItem {
  return {
    files,
    languageOptions: {
      parser: parserPlain,
    },
    name,
    rules: {
      'format/prettier': [
        'error',
        mergePrettierOptions({
          ...prettierXmlOptions,
          ...prettierOptions,
        }, {
          parser: 'xml',
          plugins: [
            '@prettier/plugin-xml',
          ],
        }),
      ],
    },
  };
}

function buildMarkdownConfigs(
  prettierOptions: VendoredPrettierOptions,
): TypedFlatConfigItem[] {
  const configs: TypedFlatConfigItem[] = [
    {
      files: [GLOB_MARKDOWN],
      languageOptions: {
        parser: parserPlain,
      },
      name: 'eienjs/formatter/markdown',
      rules: {
        'format/prettier': [
          'error',
          mergePrettierOptions(prettierOptions, {
            embeddedLanguageFormatting: 'off',
            parser: 'markdown',
          }),
        ],
      },
    },
    {
      files: [GLOB_MDX],
      languageOptions: {
        parser: parserPlain,
      },
      name: 'eienjs/formatter/mdx',
      rules: {
        'format/prettier': [
          'error',
          mergePrettierOptions(prettierOptions, {
            embeddedLanguageFormatting: 'off',
            parser: 'mdx',
          }),
        ],
      },
    },
  ];

  return configs;
}

async function buildAstroConfigs(prettierOptions: VendoredPrettierOptions): Promise<TypedFlatConfigItem[]> {
  const pluginStylistic = await interopDefault(import('@stylistic/eslint-plugin'));

  return [
    {
      files: [GLOB_ASTRO],
      languageOptions: {
        parser: parserPlain,
      },
      name: 'eienjs/formatter/astro',
      rules: {
        'format/prettier': [
          'error',
          mergePrettierOptions(prettierOptions, {
            parser: 'astro',
            plugins: [
              'prettier-plugin-astro',
            ],
          }),
        ],
      },
    },
    {
      files: [GLOB_ASTRO, GLOB_ASTRO_TS],
      name: 'eienjs/formatter/astro/disables',
      rules: {
        'antfu/consistent-chaining': 'off',
        'antfu/consistent-list-newline': 'off',
        'antfu/if-newline': 'off',
        'antfu/reasonable-newline': 'off',
        ...Object.fromEntries(
          Object.keys(pluginStylistic.rules)
            // eslint-disable-next-line unicorn/no-array-sort, unicorn/require-array-sort-compare
            .sort()
            .map((rule) => [`@stylistic/${rule}`, 'off']),
        ),
      },
    },
  ];
}

function resolveFormattersOptions(options: OptionsFormatters | true): OptionsFormatters {
  if (options !== true) {
    return options;
  }

  const isPrettierPluginXmlInScope = isPackageInScope('@prettier/plugin-xml');

  return {
    astro: isPackageInScope('prettier-plugin-astro'),
    css: true,
    html: true,
    markdown: true,
    svg: isPrettierPluginXmlInScope,
    xml: isPrettierPluginXmlInScope,
  };
}

function buildHtmlConfig(prettierOptions: VendoredPrettierOptions): TypedFlatConfigItem {
  return {
    files: [GLOB_HTML],
    languageOptions: {
      parser: parserPlain,
    },
    name: 'eienjs/formatter/html',
    rules: {
      'format/prettier': [
        'error',
        mergePrettierOptions(prettierOptions, {
          parser: 'html',
        }),
      ],
    },
  };
}

function getFormattersPackagesToEnsure(options: OptionsFormatters): (string | undefined)[] {
  return [
    'eslint-plugin-format',
    options.astro ? 'prettier-plugin-astro' : undefined,
    (options.xml || options.svg)
      ? '@prettier/plugin-xml'
      : undefined,
  ];
}

export async function formatters(
  // eslint-disable-next-line unicorn/prefer-options-parameter
  rawOptions: OptionsFormatters | true = {},
  stylistic: StylisticConfig = {},
): Promise<TypedFlatConfigItem[]> {
  const options = resolveFormattersOptions(rawOptions);

  await ensurePackages(getFormattersPackagesToEnsure(options));

  const {
    indent,
    quotes,
  } = {
    ...StylisticConfigDefaults,
    ...stylistic,
  };

  const prettierOptions: VendoredPrettierOptions = Object.assign(
    {
      arrowParens: 'always',
      endOfLine: 'auto',
      printWidth: 160,
      semi: true,
      singleQuote: quotes === 'single',
      tabWidth: typeof indent === 'number' ? indent : 2,
      trailingComma: 'all',
      useTabs: indent === 'tab',
    } satisfies VendoredPrettierOptions,
    options.prettierOptions ?? {},
  );

  const prettierXmlOptions: VendoredPrettierOptions = {
    xmlQuoteAttributes: 'double',
    xmlSelfClosingSpace: true,
    xmlSortAttributesByKey: false,
    xmlWhitespaceSensitivity: 'ignore',
  };

  const pluginFormat = await interopDefault(import('eslint-plugin-format'));

  const configs: TypedFlatConfigItem[] = [
    {
      name: 'eienjs/formatter/setup',
      plugins: {
        format: pluginFormat,
      },
    },
  ];

  if (options.css) {
    configs.push(...buildCssConfigs(prettierOptions));
  }

  if (options.html) {
    configs.push(buildHtmlConfig(prettierOptions));
  }

  if (options.xml) {
    configs.push(buildXmlLikeConfig(prettierOptions, prettierXmlOptions, [GLOB_XML], 'eienjs/formatter/xml'));
  }

  if (options.svg) {
    configs.push(buildXmlLikeConfig(prettierOptions, prettierXmlOptions, [GLOB_SVG], 'eienjs/formatter/svg'));
  }

  if (options.markdown) {
    configs.push(...buildMarkdownConfigs(prettierOptions));
  }

  if (options.astro) {
    configs.push(...(await buildAstroConfigs(prettierOptions)));
  }

  return configs;
}
