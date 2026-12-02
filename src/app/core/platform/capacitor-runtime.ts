/**
 * Reads the platform from the global the native shell injects, so web visitors and the first
 * paint never download @capacitor/core. Plugins are imported dynamically by their callers,
 * and only after one of these checks says a native shell is present.
 */
interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
}

function runtime(): CapacitorGlobal | undefined {
  return (globalThis as { Capacitor?: CapacitorGlobal }).Capacitor;
}

export function isNativePlatform(): boolean {
  return runtime()?.isNativePlatform?.() === true;
}

export function platformName(): string {
  return runtime()?.getPlatform?.() ?? 'web';
}
