import { parser as pythonParser } from '@lezer/python';

export type PythonSyntaxFinding = {
  line: number;
  kind: 'error';
  message: string;
  excerpt?: string;
};

const lineAt = (source: string, position: number) =>
  source.slice(0, position).split(/\r\n?|\n/).length;

const isClosedStringToken = (token: string) => {
  const quoteIndex = token.search(/['"]/);
  if (quoteIndex === -1) return true;

  const quote = token[quoteIndex];
  const delimiter = token.slice(quoteIndex, quoteIndex + 3) === quote.repeat(3)
    ? quote.repeat(3)
    : quote;
  if (!token.endsWith(delimiter)) return false;

  let backslashesBeforeClosingQuote = 0;
  for (let index = token.length - delimiter.length - 1; index >= 0 && token[index] === '\\'; index -= 1) {
    backslashesBeforeClosingQuote += 1;
  }
  return backslashesBeforeClosingQuote % 2 === 0;
};

const syntaxMessageAt = (line: string) => {
  const trimmed = line.trim();
  const blockHeader = /^(?:async\s+def|def|class|if|elif|else|for|while|try|except|finally|with|match|case)\b/.test(trimmed);
  if (blockHeader && !/:\s*(?:#.*)?$/.test(trimmed)) {
    return 'Python block headers must end with a colon (:).';
  }
  if (/=\s*\([^)]*[+\-*/]\s*\)|[=+\-*/]\s*$/.test(trimmed)) {
    return 'This expression is incomplete. Add the missing value or operator before continuing.';
  }
  return 'Invalid Python syntax here. Check this line for missing punctuation, a colon, or incorrect indentation.';
};

export function findPythonSyntaxErrors(source: string): PythonSyntaxFinding[] {
  const lines = source.split(/\r\n?|\n/);
  const findings: PythonSyntaxFinding[] = [];
  const reportedLines = new Set<number>();
  const addFinding = (position: number, message: string) => {
    const line = lineAt(source, position);
    if (reportedLines.has(line)) return;
    reportedLines.add(line);
    findings.push({
      line,
      kind: 'error',
      message,
      excerpt: lines[line - 1]?.trim().slice(0, 92),
    });
  };

  const tree = pythonParser.parse(source);
  tree.iterate({
    enter(node) {
      if (node.name !== 'String' && node.name !== 'FormatString') return;
      const token = source.slice(node.from, node.to);
      if (!isClosedStringToken(token)) {
        addFinding(node.from, 'Unterminated Python string literal. Add the matching quote to close this string.');
      }
    },
  });

  tree.iterate({
    enter(node) {
      if (!node.type.isError) return;
      const line = lineAt(source, node.from);
      addFinding(node.from, syntaxMessageAt(lines[line - 1] ?? ''));
    },
  });

  return findings;
}
