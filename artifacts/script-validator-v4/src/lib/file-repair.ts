export type RepairLanguage = 'html' | 'python' | 'text';

export type FileRepairResult = {
  content: string;
  changed: boolean;
  supported: boolean;
  message: string;
};

const parserByExtension: Record<string, string> = {
  css: 'css',
  htm: 'html',
  html: 'html',
  js: 'babel',
  jsx: 'babel',
  json: 'json',
  md: 'markdown',
  mdx: 'mdx',
  mjs: 'babel',
  mts: 'typescript',
  ts: 'typescript',
  tsx: 'typescript',
  svg: 'html',
  yaml: 'yaml',
  yml: 'yaml',
};

let ruffInitialization: Promise<unknown> | null = null;

async function formatPython(source: string, fileName: string) {
  const formatter = await import('@wasm-fmt/ruff_fmt/vite');
  ruffInitialization ??= formatter.default();
  await ruffInitialization;

  return formatter.format(source, fileName || 'script.py', {
    line_width: 100,
    indent_style: 'space',
    indent_width: 4,
    quote_style: 'preserve',
  });
}

async function formatWithPrettier(source: string, parser: string) {
  const [prettier, html, postcss, babel, estree, typescript, markdown, yaml] = await Promise.all([
    import('prettier/standalone'),
    import('prettier/plugins/html'),
    import('prettier/plugins/postcss'),
    import('prettier/plugins/babel'),
    import('prettier/plugins/estree'),
    import('prettier/plugins/typescript'),
    import('prettier/plugins/markdown'),
    import('prettier/plugins/yaml'),
  ]);

  return prettier.format(source, {
    parser,
    plugins: [
      html.default,
      postcss.default,
      babel.default,
      estree.default,
      typescript.default,
      markdown.default,
      yaml.default,
    ],
    printWidth: 100,
    tabWidth: 2,
    useTabs: false,
  });
}

const formatterError = (error: unknown) => {
  if (!(error instanceof Error)) return 'The formatter returned an unknown error.';
  return error.message.replace(/\s+/g, ' ').slice(0, 180);
};

export async function repairFile(
  source: string,
  language: RepairLanguage,
  fileName: string,
): Promise<FileRepairResult> {
  if (!source.trim()) {
    return {
      content: source,
      changed: false,
      supported: false,
      message: 'The file is empty. Add content before repairing it.',
    };
  }

  const extension = fileName.split('.').pop()?.toLowerCase() ?? '';
  const parser = language === 'html' ? 'html' : parserByExtension[extension];
  const supported = language === 'python' || Boolean(parser);

  if (!supported) {
    return {
      content: source,
      changed: false,
      supported: false,
      message: 'No safe formatter is available for this file type. The original is shown unchanged.',
    };
  }

  try {
    const formatted = language === 'python'
      ? await formatPython(source, fileName)
      : await formatWithPrettier(source, parser || 'html');

    const changed = formatted !== source;
    return {
      content: formatted,
      changed,
      supported: true,
      message: changed
        ? 'Safe formatting was applied locally. The code was not executed.'
        : 'No formatting changes were needed. The file was checked locally.',
    };
  } catch (error) {
    return {
      content: source,
      changed: false,
      supported: true,
      message: `The formatter could not safely repair this file. The original is shown. ${formatterError(error)}`,
    };
  }
}
