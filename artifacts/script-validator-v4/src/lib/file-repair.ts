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

const windows1252SpecialBytes: Record<string, number> = {
  '€': 0x80,
  '‚': 0x82,
  'ƒ': 0x83,
  '„': 0x84,
  '…': 0x85,
  '†': 0x86,
  '‡': 0x87,
  'ˆ': 0x88,
  '‰': 0x89,
  'Š': 0x8a,
  '‹': 0x8b,
  'Œ': 0x8c,
  'Ž': 0x8e,
  '‘': 0x91,
  '’': 0x92,
  '“': 0x93,
  '”': 0x94,
  '•': 0x95,
  '–': 0x96,
  '—': 0x97,
  '˜': 0x98,
  '™': 0x99,
  'š': 0x9a,
  '›': 0x9b,
  'œ': 0x9c,
  'ž': 0x9e,
  'Ÿ': 0x9f,
};

const mojibakeSignal = /[ÃÂâð](?=[\u0080-\u00ff\u0152\u0153\u0192\u2013-\u203a\u20ac])/gu;

function windows1252Byte(character: string) {
  const codePoint = character.codePointAt(0)!;
  if (codePoint <= 0x7f || (codePoint >= 0xa0 && codePoint <= 0xff)) return codePoint;
  return windows1252SpecialBytes[character];
}

function countMojibakeSignals(value: string) {
  return [...value.matchAll(mojibakeSignal)].length;
}

function decodeMojibakeRun(value: string) {
  if (countMojibakeSignals(value) === 0) return null;

  const bytes = Array.from(value, windows1252Byte);
  if (bytes.some((byte) => byte === undefined)) return null;

  try {
    const decoded = new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes as number[]));
    return countMojibakeSignals(decoded) < countMojibakeSignals(value) ? decoded : null;
  } catch {
    return null;
  }
}

function repairMojibakePass(source: string) {
  const characters = Array.from(source);
  let output = '';
  let replacements = 0;

  for (let index = 0; index < characters.length;) {
    const character = characters[index];
    const codePoint = character.codePointAt(0)!;
    if (codePoint <= 0x7f || windows1252Byte(character) === undefined) {
      output += character;
      index += 1;
      continue;
    }

    let end = index + 1;
    while (
      end < characters.length
      && characters[end].codePointAt(0)! > 0x7f
      && windows1252Byte(characters[end]) !== undefined
    ) {
      end += 1;
    }

    const run = characters.slice(index, end).join('');
    const decoded = decodeMojibakeRun(run);
    if (decoded === null) {
      output += run;
    } else {
      output += decoded;
      replacements += 1;
    }
    index = end;
  }

  return { content: output, replacements };
}

function repairMojibake(source: string) {
  let content = source;
  let replacements = 0;

  for (let pass = 0; pass < 3; pass += 1) {
    const repaired = repairMojibakePass(content);
    content = repaired.content;
    replacements += repaired.replacements;
    if (repaired.replacements === 0) break;
  }

  return { content, changed: content !== source, replacements };
}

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

  const encoding = repairMojibake(source);
  const extension = fileName.split('.').pop()?.toLowerCase() ?? '';
  const parser = language === 'html' ? 'html' : parserByExtension[extension];
  const supported = language === 'python' || Boolean(parser);

  if (!supported) {
    if (encoding.changed) {
      return {
        content: encoding.content,
        changed: true,
        supported: false,
        message: 'Common UTF-8 mojibake was corrected locally. No formatter is available for this file type.',
      };
    }

    return {
      content: source,
      changed: false,
      supported: false,
      message: 'No safe formatter is available for this file type. The original is shown unchanged.',
    };
  }

  try {
    const formatted = language === 'python'
      ? await formatPython(encoding.content, fileName)
      : await formatWithPrettier(encoding.content, parser || 'html');

    const changed = formatted !== source;
    return {
      content: formatted,
      changed,
      supported: true,
      message: changed
        ? encoding.changed
          ? `UTF-8 mojibake was corrected locally and the file was formatted. The code was not executed.`
          : 'Safe formatting was applied locally. The code was not executed.'
        : 'No formatting changes were needed. The file was checked locally.',
    };
  } catch (error) {
    return {
      content: encoding.content,
      changed: encoding.changed,
      supported: true,
      message: encoding.changed
        ? `UTF-8 mojibake was corrected, but the formatter could not repair the file. ${formatterError(error)}`
        : `The formatter could not safely repair this file. The original is shown. ${formatterError(error)}`,
    };
  }
}
