import { isNativePlatform, platformName } from './capacitor-runtime';

interface Shell {
  androidBridge?: unknown;
  webkit?: unknown;
  CapacitorCustomPlatform?: unknown;
}
const shell = globalThis as Shell;

describe('capacitor-runtime', () => {
  afterEach(() => {
    delete shell.androidBridge;
    delete shell.webkit;
    delete shell.CapacitorCustomPlatform;
  });

  it('is web, not native, with no bridge injected', () => {
    expect(platformName()).toBe('web');
    expect(isNativePlatform()).toBe(false);
  });

  it('detects Android from the bridge the shell injects, without @capacitor/core loaded', () => {
    shell.androidBridge = {};
    expect(platformName()).toBe('android');
    expect(isNativePlatform()).toBe(true);
  });

  it('detects iOS from the WebKit bridge handler', () => {
    shell.webkit = { messageHandlers: { bridge: {} } };
    expect(platformName()).toBe('ios');
    expect(isNativePlatform()).toBe(true);
  });

  it('lets a custom platform win over the bridge', () => {
    shell.androidBridge = {};
    shell.CapacitorCustomPlatform = { name: 'electron' };
    expect(platformName()).toBe('electron');
  });
});
