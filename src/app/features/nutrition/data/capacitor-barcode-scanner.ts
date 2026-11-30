import { Injectable } from '@angular/core';

/**
 * El escáner de códigos de barras del entorno: `scan()` devuelve lo que se leyó, o `null` cuando no
 * hay código. Cancelar, negar el permiso o no tener cámara no son finales distintos para quien lo usa:
 * los tres dejan el camino numérico intacto, así que no hay nada que clasificar ni que mostrar.
 */
export abstract class BarcodeScanner {
  abstract isAvailable(): Promise<boolean>;
  abstract scan(): Promise<string | null>;
}

/** Capacitor define `window.Capacitor` solo dentro de la app nativa; en la web no existe. */
function nativePlatform(): string | undefined {
  const capacitor = (globalThis as { Capacitor?: { getPlatform?: () => string } }).Capacitor;
  return capacitor?.getPlatform?.();
}

/**
 * El plugin se carga recién al escanear: así no entra al bundle inicial de la web (trae html5-qrcode).
 * Se devuelve el módulo y no el plugin: el plugin es un Proxy de Capacitor que también responde a
 * `then`, así que devolverlo desde una función async o hacerle await llamaría a su `then()`, que en
 * Android no existe y deja la promesa colgada para siempre.
 */
function barcodeScannerModule(): Promise<typeof import('@capacitor/barcode-scanner')> {
  return import('@capacitor/barcode-scanner');
}

/**
 * La cámara de la APK de Android, y solo esa: en la web y en iOS no está disponible y el camino sigue
 * siendo la entrada numérica (D2.8). Escanea con ZXing, que corre en el teléfono: ni la imagen ni nada
 * del usuario sale de ahí, y al proveedor solo se le pregunta por un código.
 */
@Injectable()
export class CapacitorBarcodeScannerSource extends BarcodeScanner {
  async isAvailable(): Promise<boolean> {
    if (nativePlatform() !== 'android') return false;
    try {
      await barcodeScannerModule();
      return true;
    } catch {
      return false;
    }
  }

  async scan(): Promise<string | null> {
    if (nativePlatform() !== 'android') return null;
    try {
      const {
        CapacitorBarcodeScanner,
        CapacitorBarcodeScannerAndroidScanningLibrary,
        CapacitorBarcodeScannerCameraDirection,
        CapacitorBarcodeScannerScanOrientation,
        CapacitorBarcodeScannerTypeHint,
      } = await barcodeScannerModule();
      const { ScanResult } = await CapacitorBarcodeScanner.scanBarcode({
        // Todos los formatos: lo que no sea un GTIN lo decide la app, no la cámara.
        hint: CapacitorBarcodeScannerTypeHint.ALL,
        cameraDirection: CapacitorBarcodeScannerCameraDirection.BACK,
        scanOrientation: CapacitorBarcodeScannerScanOrientation.ADAPTIVE,
        android: { scanningLibrary: CapacitorBarcodeScannerAndroidScanningLibrary.ZXING },
      });
      const text = ScanResult.trim();
      return text === '' ? null : text;
    } catch {
      // Cancelar y negar el permiso llegan acá como rechazo del plugin: no hay código que usar.
      return null;
    }
  }
}
