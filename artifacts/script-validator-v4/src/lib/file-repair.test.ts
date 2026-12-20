import { beforeEach, describe, expect, it, vi } from 'vitest';
import { repairFile } from './file-repair';

vi.mock('@wasm-fmt/ruff_fmt/vite', () => ({
  default: vi.fn(async () => undefined),
  format: vi.fn((source: string) => source.replace('value=1', 'value = 1\n')),
}));

describe('repairFile', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('formats Python locally without running it', async () => {
    const result = await repairFile('value=1', 'python', 'script.py');

    expect(result).toMatchObject({
      content: 'value = 1\n',
      changed: true,
      supported: true,
    });
    expect(result.message).toContain('code was not executed');
  });

  it('formats HTML and breaks long lines into readable output', async () => {
    const result = await repairFile('<main><p>A long line</p><p>Another line</p></main>', 'html', 'page.html');

    expect(result.supported).toBe(true);
    expect(result.changed).toBe(true);
    expect(result.content).toContain('\n');
    expect(Math.max(...result.content.split('\n').map((line) => line.length))).toBeLessThanOrEqual(120);
  });

  it('repairs UTF-8 mojibake in HTML before formatting the downloadable copy', async () => {
    const result = await repairFile('<p>Ãœbersicht fÃ¼r Ã¶ffnen â†—</p>', 'html', 'portal.html');

    expect(result.content).toContain('<p>Übersicht für öffnen ↗</p>');
    expect(result.changed).toBe(true);
    expect(result.message).toContain('UTF-8 mojibake was corrected');
  });

  it('repairs mojibake in plain text while preserving normal Unicode and emoji', async () => {
    const result = await repairFile('App Ã¶ffnen — für 😀', 'text', 'note.txt');
    const alreadyValid = await repairFile('App öffnen — für 😀', 'text', 'valid.txt');

    expect(result).toMatchObject({
      content: 'App öffnen — für 😀',
      changed: true,
      supported: false,
    });
    expect(result.message).toContain('corrected locally');
    expect(alreadyValid.content).toBe('App öffnen — für 😀');
    expect(alreadyValid.changed).toBe(false);
  });

  it('repairs double-encoded UTF-8 sequences without executing content', async () => {
    const result = await repairFile('<p>ÃƒÂ¼ber 😃</p>', 'html', 'page.html');

    expect(result.content).toContain('<p>über 😃</p>');
  });

  it('leaves unsupported plain text unchanged with an explanation', async () => {
    const source = 'A note with trailing spaces.  \n';
    const result = await repairFile(source, 'text', 'note.txt');

    expect(result).toMatchObject({ content: source, changed: false, supported: false });
    expect(result.message).toContain('original is shown unchanged');
  });

  it('leaves an empty file unchanged and explains why', async () => {
    const result = await repairFile('', 'text', 'empty.txt');

    expect(result).toMatchObject({ content: '', changed: false, supported: false });
    expect(result.message).toContain('file is empty');
  });
});
