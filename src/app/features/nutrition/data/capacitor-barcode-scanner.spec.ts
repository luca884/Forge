/**
 * El adaptador de la cámara: solo en Android, siempre por ZXing offline y sin arrastrar el plugin al
 * bundle inicial de la web. Cancelar, negar el permiso o no tener cámara no son errores: la respuesta
 * es "no hay código" y el camino numérico queda intacto.
 */
import { CapacitorBarcodeScannerSource } from './capacitor-barcode-scanner';

// El módulo real mueve html5-qrcode y el registro del plugin: se reemplaza entero.
const plugin = { scanBarcode: jest.fn() };
jest.mock('@capacitor/barcode-scanner', () => ({
  CapacitorBarcodeScanner: plugin,
  CapacitorBarcodeScannerCameraDirection: { BACK: 1, FRONT: 2 },
  CapacitorBarcodeScannerScanOrientation: { PORTRAIT: 1, LANDSCAPE: 2, ADAPTIVE: 3 },
  CapacitorBarcodeScannerAndroidScanningLibrary: { ZXING: 'zxing', MLKIT: 'mlkit' },
  CapacitorBarcodeScannerTypeHint: { ALL: 17, EAN_13: 9 },
}));

const GTIN = '7790895000782';

function setPlatform(platform: 'android' | 'ios' | 'web'): void {
  (globalThis as { Capacitor?: unknown }).Capacitor = {
    isNativePlatform: () => platform !== 'web',
    getPlatform: () => platform,
  };
}

describe('CapacitorBarcodeScannerSource', () => {
  const scanner = new CapacitorBarcodeScannerSource();

  beforeEach(() => {
    plugin.scanBarcode.mockReset();
    setPlatform('android');
  });
  afterAll(() => setPlatform('web'));

  it('en la web no hay cámara y el plugin nunca se toca', async () => {
    setPlatform('web');

    await expect(scanner.isAvailable()).resolves.toBe(false);
    await expect(scanner.scan()).resolves.toBeNull();
    expect(plugin.scanBarcode).not.toHaveBeenCalled();
  });

  it('en iOS tampoco: la cámara es solo de Android', async () => {
    setPlatform('ios');

    await expect(scanner.isAvailable()).resolves.toBe(false);
    await expect(scanner.scan()).resolves.toBeNull();
    expect(plugin.scanBarcode).not.toHaveBeenCalled();
  });

  it('en Android está disponible', async () => {
    await expect(scanner.isAvailable()).resolves.toBe(true);
  });

  it('escanea con ZXing, sin servicio, y devuelve el texto leído', async () => {
    plugin.scanBarcode.mockResolvedValue({ ScanResult: GTIN, format: 9 });

    await expect(scanner.scan()).resolves.toBe(GTIN);
    expect(plugin.scanBarcode).toHaveBeenCalledWith({
      hint: 17,
      cameraDirection: 1,
      scanOrientation: 3,
      android: { scanningLibrary: 'zxing' },
    });
  });

  it('un escaneo cancelado o sin permiso no es un error: no hay código', async () => {
    plugin.scanBarcode.mockRejectedValue(new Error('OS-PLUG-BARC-0007'));

    await expect(scanner.scan()).resolves.toBeNull();
  });

  it('un resultado vacío tampoco es un código', async () => {
    plugin.scanBarcode.mockResolvedValue({ ScanResult: '   ', format: 9 });

    await expect(scanner.scan()).resolves.toBeNull();
  });
});
