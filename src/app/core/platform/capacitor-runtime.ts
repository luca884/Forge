/**
 * Detects the native shell without loading @capacitor/core, so web visitors and the first paint
 * never download it. `window.Capacitor.isNativePlatform` is defined by that library, not by the
 * native bridge, so it cannot be read before the library loads: this mirrors the library's own
 * platform lookup (custom platform, then the bridge objects the native shells inject).
 * Plugins are imported dynamically by callers, only after this says a native shell is present.
 */
interface CapacitorWindow {
  CapacitorCustomPlatform?: { name?: string };
  androidBridge?: unknown;
  webkit?: { messageHandlers?: { bridge?: unknown } };
}

export function platformName(): string {
  const win = globalThis as CapacitorWindow;
  if (win.CapacitorCustomPlatform?.name) return win.CapacitorCustomPlatform.name;
  if (win.androidBridge) return 'android';
  if (win.webkit?.messageHandlers?.bridge) return 'ios';
  return 'web';
}

export function isNativePlatform(): boolean {
  return platformName() !== 'web';
}
