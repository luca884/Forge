import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Capacitor } from '@capacitor/core';

/**
 * Time the blob URL stays alive after the click. Mobile Safari reads the blob
 * asynchronously and fails if the URL is revoked right away (same delay as FileSaver.js).
 */
export const REVOKE_DELAY_MS = 40_000;

/** UTF-8 byte order mark: makes spreadsheet apps (Excel) read accents correctly. */
const UTF8_BOM = '﻿';

/** Downloads generated text in the browser or shares it from native cache. */
@Injectable({ providedIn: 'root' })
export class FileDownloadService {
  private readonly document = inject(DOCUMENT);

  /** Resolves to false if the native share sheet is dismissed. */
  downloadCsv(filename: string, content: string): Promise<boolean> {
    return this.download(filename, UTF8_BOM + content, 'text/csv;charset=utf-8');
  }

  /** Resolves to false on dismissal. No BOM: the file is read back by JSON.parse. */
  downloadJson(filename: string, content: string): Promise<boolean> {
    return this.download(filename, content, 'application/json;charset=utf-8');
  }

  private async download(filename: string, content: string, type: string): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) {
      this.downloadBlob(filename, new Blob([content], { type }));
      return true;
    }

    const [{ Directory, Encoding, Filesystem }, { Share }] = await Promise.all([
      import('@capacitor/filesystem'),
      import('@capacitor/share'),
    ]);
    const { uri } = await Filesystem.writeFile({
      path: filename,
      data: content,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    try {
      await Share.share({ title: filename, files: [uri] });
      return true;
    } catch (err) {
      if (err instanceof Error && err.message === 'Share canceled') return false;
      throw err;
    }
  }

  private downloadBlob(filename: string, blob: Blob): void {
    const url = URL.createObjectURL(blob);
    const link = this.document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    // Some browsers ignore clicks on links that are not in the document.
    this.document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
  }
}
