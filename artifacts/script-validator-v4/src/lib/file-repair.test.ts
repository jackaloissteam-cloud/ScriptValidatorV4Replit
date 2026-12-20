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
