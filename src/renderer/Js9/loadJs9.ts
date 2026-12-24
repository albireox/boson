/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: loadJs9.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// JS9 (https://js9.si.edu) displays FITS images. It is not a module: it adds itself to
// the window, and has to be loaded with script elements. Its files are copied from
// node_modules by the plugin in vite.config.ts.

interface DisplayOptions {
  display: string;
}

/** The part of the public API that boson uses. See https://js9.si.edu/js9/help. */
export interface Js9Api {
  /** Whether everything has been loaded. It is not part of the public API. */
  readied?: boolean;
  AddDivs: (id: string) => void;
  Load: (
    file: Blob,
    options: { onload: () => void },
    display: DisplayOptions
  ) => void;
  CloseImage: (options: DisplayOptions & { clear?: boolean }) => void;
  ResizeDisplay: (
    width: number,
    height: number,
    options: DisplayOptions
  ) => void;
  SetColormap: (colormap: string, options: DisplayOptions) => void;
  SetScale: (scale: string, options: DisplayOptions) => void;
  SetZoom: (zoom: string, options: DisplayOptions) => void;
  SetPan: (x: number, y: number, options: DisplayOptions) => void;
  GetImageData: (
    options: DisplayOptions
  ) => { width: number; height: number } | null;
}

declare global {
  interface Window {
    JS9?: Js9Api;
    JS9Prefs?: object;
  }
}

const DIRECTORY = '/js9/';
const TIMEOUT = 30_000;

const PREFERENCES = {
  globalOpts: {
    installDir: DIRECTORY,
    // There is no server to analyse the images.
    helperType: 'none',
    loadProxy: false,
    fits2fits: 'never',
    alerts: false,
    // Only from boson, and not with the mouse.
    resize: true,
    resizeHandle: false,
    localStorage: false,
    postMessage: false,
    clearImageMemory: 'always',
    // The content security policy does not allow WebAssembly.
    useWasm: false,
    panWithinDisplay: true,
  },
  imageOpts: { colormap: 'grey', scale: 'linear' },
};

function addElement(element: HTMLScriptElement | HTMLLinkElement) {
  return new Promise<void>((resolve, reject) => {
    element.addEventListener('load', () => resolve());
    element.addEventListener('error', () =>
      reject(new Error('Failed loading JS9'))
    );
    document.head.append(element);
  });
}

function addStyle(file: string) {
  const element = document.createElement('link');
  element.rel = 'stylesheet';
  element.href = DIRECTORY + file;
  return addElement(element);
}

function addScript(file: string) {
  const element = document.createElement('script');
  element.src = DIRECTORY + file;
  return addElement(element);
}

async function load() {
  window.JS9Prefs = PREFERENCES;
  await Promise.all([addStyle('js9support.css'), addStyle('js9.css')]);
  await addScript('js9support.min.js');
  await addScript('js9.min.js');

  // JS9 loads other files, and announces that it is ready with a jQuery event.
  const start = performance.now();
  while (!window.JS9?.readied) {
    if (performance.now() - start > TIMEOUT) {
      throw new Error('Timed out loading JS9');
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return window.JS9;
}

let loading: Promise<Js9Api> | null = null;

/** Loads JS9, only the first time. */
export default function loadJs9() {
  loading ??= load();
  return loading;
}
