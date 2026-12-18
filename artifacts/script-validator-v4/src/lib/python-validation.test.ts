import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findPythonSyntaxErrors } from './python-validation';

describe('findPythonSyntaxErrors', () => {
  it('accepts valid Python with strings, comments, and nested delimiters', () => {
    const source = [
      'def render(item):',
      '    # A bracket in a comment should not matter: (',
      '    text = f"item: {item[\'name\']}"',
      '    message = """a multiline',
      'string"""',
      '    return {"text": text, "message": message}',
    ].join('\n');

    expect(findPythonSyntaxErrors(source)).toEqual([]);
  });

  it('reports a missing colon on a Python block header', () => {
    const findings = findPythonSyntaxErrors('if ready\n    print("go")');

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      line: 1,
      kind: 'error',
      message: 'Python block headers must end with a colon (:).',
    });
  });

  it('reports invalid indentation with a line number', () => {
    const findings = findPythonSyntaxErrors('def run():\n  first = 1\n    second = 2');

    expect(findings).toHaveLength(1);
    expect(findings[0].line).toBe(3);
    expect(findings[0].message).toContain('incorrect indentation');
  });

  it('reports an incomplete expression', () => {
    const findings = findPythonSyntaxErrors('value = (1 + )');

    expect(findings).toHaveLength(1);
    expect(findings[0].message).toContain('expression is incomplete');
  });

  it('reports an unterminated single-quoted string', () => {
    const findings = findPythonSyntaxErrors('message = "unfinished');

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      line: 1,
      kind: 'error',
      message: 'Unterminated Python string literal. Add the matching quote to close this string.',
    });
  });

  it('reports an unterminated multiline string', () => {
    const findings = findPythonSyntaxErrors('message = """unfinished\nstill unfinished');

    expect(findings[0]).toMatchObject({ line: 1, kind: 'error' });
    expect(findings[0].message).toContain('Unterminated Python string literal');
  });

  it('accepts the supplied Pythonista script without syntax findings', () => {
    const source = readFileSync(
      new URL('../../../../attached_assets/Pasted--coding-utf-8-DRUDE-AI-API-Toolkit-for-iPhone-Pythonist_1789827437814.txt', import.meta.url),
      'utf8',
    );

    expect(findPythonSyntaxErrors(source)).toEqual([]);
  });
});
