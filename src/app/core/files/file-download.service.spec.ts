import { TestBed } from '@angular/core/testing';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

import { FileDownloadService, REVOKE_DELAY_MS } from './file-download.service';

jest.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: jest.fn() } }));
jest.mock('@capacitor/filesystem', () => ({
  Directory: { Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
  Filesystem: { writeFile: jest.fn() },
}));
jest.mock('@capacitor/share', () => ({ Share: { share: jest.fn() } }));

function readBytes(blob: Blob): Promise<number[]> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(Array.from(new Uint8Array(reader.result as ArrayBuffer)));
    reader.readAsArrayBuffer(blob);
  });
}

function readText(blob: Blob): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.readAsText(blob);
  });
}

describe('FileDownloadService', () => {
  // jsdom has no blob URLs: install fakes and put back whatever was there.
  const originalCreate = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
  const originalRevoke = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');
  let writeFile: jest.SpiedFunction<typeof Filesystem.writeFile>;
  let share: jest.SpiedFunction<typeof Share.share>;
  let createObjectURL: jest.Mock;
  let revokeObjectURL: jest.Mock;
  let clicked: { download: string; href: string; inDocument: boolean }[];

  function restore(name: 'createObjectURL' | 'revokeObjectURL', descriptor: PropertyDescriptor | undefined): void {
    if (descriptor) Object.defineProperty(URL, name, descriptor);
    else delete (URL as unknown as Record<string, unknown>)[name];
  }

  beforeEach(() => {
    jest.mocked(Capacitor.isNativePlatform).mockReturnValue(false);
    writeFile = jest.spyOn(Filesystem, 'writeFile').mockReset();
    share = jest.spyOn(Share, 'share').mockReset();
    createObjectURL = jest.fn().mockReturnValue('blob:forge');
    revokeObjectURL = jest.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectURL, configurable: true, writable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURL, configurable: true, writable: true });
    clicked = [];
    jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push({ download: this.download, href: this.getAttribute('href') ?? '', inDocument: this.isConnected });
    });
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    restore('createObjectURL', originalCreate);
    restore('revokeObjectURL', originalRevoke);
    jest.restoreAllMocks();
    jest.useRealTimers();
    TestBed.resetTestingModule();
  });

  it('saves the CSV as UTF-8 with a BOM, so spreadsheet apps keep the accents', async () => {
    await TestBed.inject(FileDownloadService).downloadCsv('forge-historial-2026-10-28.csv', 'ejercicio\r\nPress inclinado, mancuernas\r\n');

    const blob = createObjectURL.mock.calls[0][0] as Blob;
    expect(blob.type).toBe('text/csv;charset=utf-8');
    const bytes = await readBytes(blob);
    expect(bytes.slice(0, 3)).toEqual([0xef, 0xbb, 0xbf]);
    expect(await readText(blob.slice(3))).toBe('ejercicio\r\nPress inclinado, mancuernas\r\n');
    expect(writeFile).not.toHaveBeenCalled();
    expect(share).not.toHaveBeenCalled();
  });

  it('clicks a link with the file name and leaves no link behind', async () => {
    await TestBed.inject(FileDownloadService).downloadCsv('forge-historial-2026-10-28.csv', 'x\r\n');

    expect(clicked).toEqual([{ download: 'forge-historial-2026-10-28.csv', href: 'blob:forge', inDocument: true }]);
    expect(document.querySelector('a[download]')).toBeNull();
  });

  it('saves JSON as plain UTF-8 (no BOM: JSON.parse would choke on it) through the same link', async () => {
    await TestBed.inject(FileDownloadService).downloadJson('forge-respaldo-2026-11-05.json', '{"format":"forge-backup","nombre":"Día"}');

    const blob = createObjectURL.mock.calls[0][0] as Blob;
    expect(blob.type).toBe('application/json;charset=utf-8');
    expect(await readText(blob)).toBe('{"format":"forge-backup","nombre":"Día"}');
    expect(clicked).toEqual([{ download: 'forge-respaldo-2026-11-05.json', href: 'blob:forge', inDocument: true }]);
    expect(writeFile).not.toHaveBeenCalled();
    expect(share).not.toHaveBeenCalled();
  });

  it('frees the blob URL only after a delay, so mobile browsers can finish the download', async () => {
    jest.useFakeTimers();
    await TestBed.inject(FileDownloadService).downloadCsv('f.csv', 'x\r\n');

    jest.advanceTimersByTime(REVOKE_DELAY_MS - 1);
    expect(revokeObjectURL).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:forge');
  });

  describe('native downloads', () => {
    beforeEach(() => {
      jest.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
    });

    it.each([
      { method: 'downloadCsv', filename: 'historial.csv', content: 'ejercicio\r\nDía\r\n', prefix: '\uFEFF' },
      { method: 'downloadJson', filename: 'respaldo.json', content: '{"nombre":"Día"}', prefix: '' },
    ] as const)('writes and shares $filename from the cache instead of using a blob URL', async ({ method, filename, content, prefix }) => {
      const uri = `file:///data/user/0/com.luca.forge/cache/${filename}`;
      writeFile.mockResolvedValue({ uri });
      share.mockResolvedValue({});

      await expect(TestBed.inject(FileDownloadService)[method](filename, content)).resolves.toBe(true);

      expect(writeFile).toHaveBeenCalledTimes(1);
      expect(writeFile).toHaveBeenCalledWith({
        path: filename,
        data: prefix + content,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });
      expect(share).toHaveBeenCalledTimes(1);
      expect(share).toHaveBeenCalledWith({ title: filename, files: [uri] });
      expect(createObjectURL).not.toHaveBeenCalled();
      expect(clicked).toEqual([]);
    });

    it('rejects a write failure without opening the share sheet', async () => {
      const error = new Error('Cache write failed');
      writeFile.mockRejectedValue(error);

      await expect(TestBed.inject(FileDownloadService).downloadJson('respaldo.json', '{}')).rejects.toBe(error);
      expect(share).not.toHaveBeenCalled();
      expect(createObjectURL).not.toHaveBeenCalled();
    });

    it('rejects a share failure', async () => {
      const error = new Error('Error sharing item');
      writeFile.mockResolvedValue({ uri: 'file:///cache/respaldo.json' });
      share.mockRejectedValue(error);

      await expect(TestBed.inject(FileDownloadService).downloadJson('respaldo.json', '{}')).rejects.toBe(error);
      expect(createObjectURL).not.toHaveBeenCalled();
    });

    it('reports a dismissed share sheet as canceled, not as a download or an error', async () => {
      writeFile.mockResolvedValue({ uri: 'file:///cache/respaldo.json' });
      share.mockRejectedValue(new Error('Share canceled'));

      await expect(TestBed.inject(FileDownloadService).downloadJson('respaldo.json', '{}')).resolves.toBe(false);
      expect(share).toHaveBeenCalledTimes(1);
      expect(createObjectURL).not.toHaveBeenCalled();
    });
  });
});
