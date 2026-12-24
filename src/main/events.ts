/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-23
 *  @Filename: events.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { exec } from 'child_process';
import { randomUUID } from 'crypto';
import { appendFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  MessageBoxOptions,
  safeStorage,
  shell,
  WebContents,
} from 'electron';
import { promisify } from 'util';
import { createWindow } from './main';
import { config, store, subscriptions as storeSubscriptions } from './store';
import connectAndAuthorise from './tron/tools';
import { tron } from './tron/tron';
import { CommandStatus } from './tron/types';
import { playSound } from './utils';
const fs = require('fs');
const os = require('os');

export default function loadEvents() {
  // app events
  ipcMain.handle('app:get-version', () => app.getVersion());
  ipcMain.handle('app:is-packaged', () => app.isPackaged);
  ipcMain.handle('app:new-window', async (event, name) => createWindow(name));
  ipcMain.handle('app:reload-window', async (event) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    window?.reload();
  });
  ipcMain.handle('app:is-focused', async () => {
    return BrowserWindow.getAllWindows().some((win) => win.isFocused());
  });
  ipcMain.handle('app:resize-window', (event, width: number, height: number) => {
    const browserWindow = BrowserWindow.fromWebContents(event.sender);
    if (browserWindow) {
      browserWindow.setContentSize(width, height);
    }
  });

  // tron
  ipcMain.handle('tron:get-status', () => tron.status);
  ipcMain.handle('tron:get-last-connected', () => tron.lastConnected);
  ipcMain.handle('tron:connect', () => tron.connect());
  ipcMain.handle('tron:disconnect', () => tron.disconnect());
  ipcMain.handle(
    'tron:connect-and-authorise',
    async (event, authorise = true, force = false) =>
      connectAndAuthorise({ authorise, force })
  );
  ipcMain.on('tron:get-credentials', async (event) => {
    event.returnValue = [
      tron.status,
      tron.user,
      tron.program,
      tron.host,
      tron.port,
    ];
  });
  ipcMain.handle('tron:subscribe', async (event) =>
    tron.subscribeWindow(event.sender)
  );
  ipcMain.handle('tron:unsubscribe', async (event) =>
    tron.unsubscribeWindow(event.sender)
  );
  ipcMain.handle(
    'tron:subscribe-keywords',
    async (event, keywords: string[], getKeys: boolean) =>
      tron.subscribeKeywordListener(event.sender, keywords, getKeys)
  );
  ipcMain.handle('tron:unsubscribe-keywords', async (event) =>
    tron.unsubscribeKeywordListener(event.sender)
  );
  ipcMain.handle('tron:all-replies', async (event, last?: number) =>
    tron.getReplies(last)
  );
  ipcMain.handle('tron:actors', async () => tron.getActors());
  ipcMain.handle('tron:get-all-keywords', async (_, keyword) => {
    return tron.trackedKeywordsAll.get(keyword) ?? [];
  });
  ipcMain.handle(
    'tron:send',
    async (event, command: string, raise = false, internal = false) => {
      const cmd = tron.sendCommand(command, internal);

      await cmd.awaitUntilDone();
      delete cmd.lock; // Lock cannot be serialised and anyway it's not needed.

      if (cmd.status === CommandStatus.Failed && raise) {
        throw Error(`Command ${cmd.rawCommand} failed.`);
      }

      return cmd;
    }
  );

  // store
  ipcMain.on('store:get', async (event, val: string, mode = 'normal') => {
    if (mode === 'normal') {
      event.returnValue = store.get(val, config[val as keyof typeof config]);
    } else if (mode === 'default') {
      event.returnValue = config[val as keyof typeof config] ?? undefined;
    } else if (mode === 'merge') {
      const def = config[val as keyof typeof config] ?? {};
      const user: { [key: string]: unknown } = store.get(val);
      event.returnValue = { ...def, ...user };
    } else {
      event.returnValue = undefined;
    }
  });
  ipcMain.handle('store:set', async (event, key, val) => {
    store.set(key, val);
  });
  ipcMain.handle('store:delete', async (event, key) => {
    store.delete(key);
  });
  ipcMain.handle('store:clear', async () => {
    store.clear();
  });
  ipcMain.handle(
    'store:subscribe',
    async (event, property, channel: string) => {
      const unsubscribe = store.onDidChange(
        property,
        (newValue) =>
          !event.sender.isDestroyed() && event.sender.send(channel, newValue)
      );
      storeSubscriptions.set(channel, unsubscribe);
    }
  );
  ipcMain.handle('store:unsubscribe', async (event, channel: string) => {
    const unsubscribe = storeSubscriptions.get(channel);
    if (unsubscribe) unsubscribe();
  });

  // safe storage passwords
  ipcMain.handle('safe:get', async (event, key) => {
    const value: string | undefined = store.get(`keys.${key}`);
    if (value) {
      const buffer = Buffer.from(value, 'latin1');
      return safeStorage.decryptString(buffer);
    }
  });
  ipcMain.handle('safe:set', async (event, key, value) => {
    const buffer = safeStorage.encryptString(value);
    store.set(`keys.${key}`, buffer.toString('latin1'));
  });

  // tools
  ipcMain.on('tools:get-uuid', async (event) => {
    event.returnValue = randomUUID();
  });
  ipcMain.handle(
    'tools:open-in-application',
    async (event, command: string) => {
      const execP = promisify(exec);

      const { stdout, stderr } = await execP(command);

      if (stderr) {
        throw Error(stderr);
      }

      return stdout;
    }
  );

  ipcMain.handle('tools:open-in-browser', async (event, path: string) =>
    shell.openExternal(path)
  );

  ipcMain.handle('tools:play-sound', async (event, type: string) => {
    playSound(type);
  });

  ipcMain.handle(
    'tools:create-local-copy',
    async (event, path: string, name: string) => {
      try {
        const localPath = os.homedir() + '/.config/sdss/boson/sounds/';
        fs.mkdir(localPath, { recursive: true }, (err) => {
          if (err) throw err;
        });
        fs.copyFileSync(path, localPath + name, fs.constants.COPYFILE_EXCL);
        return localPath + name;
      } catch {
        return false;
      }
    }
  );

  ipcMain.handle('tools:verify-sound-list', async (event) => {
    const soundList = store.get('audio.user_sounds');
    let toRemove = [];
    for (const sound of soundList) {
      if (sound.startsWith('/')) {
        try {
          fs.statSync(sound);
        } catch (e) {
          toRemove.push(sound);
        }
      }
    }
    const newSoundList = soundList.filter(
      (missing) => !toRemove.includes(missing)
    );
    return newSoundList;
  });

  // Dialogs
  ipcMain.handle(
    'dialog:show-message-box',
    async (event, options: MessageBoxOptions) => {
      const result = await dialog.showMessageBox(options);
      return result;
    }
  );
  ipcMain.handle(
    'dialog:show-error-box',
    async (event, title: string, content: string) => {
      await dialog.showErrorBox(title, content);
    }
  );

  ipcMain.handle('dialog:list-files', async (event) => {
    const selection = await dialog.showOpenDialog({
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Sounds', extensions: ['wav', 'mp3'] }],
    });
    return selection;
  });

  const commandFiles = new WeakMap<WebContents, string>();
  const pointingFiles = new WeakMap<WebContents, { path: string; simulation: boolean }>();

  ipcMain.handle('scripts:open', async ({ sender }, kind: 'commands' | 'grid') => {
    const parent = BrowserWindow.fromWebContents(sender);
    if (!parent || (kind !== 'commands' && kind !== 'grid')) return null;
    const selection = await dialog.showOpenDialog(parent, {
      title: kind === 'commands' ? 'Open command file' : 'Open azimuth/altitude grid',
      properties: ['openFile'],
    });
    if (selection.canceled) return null;
    const [path] = selection.filePaths;
    const text = await readFile(path, 'utf8');
    if (kind === 'commands') commandFiles.set(sender, path);
    return { path, text };
  });

  ipcMain.handle('scripts:save-commands', async ({ sender }, text: string, saveAs: boolean) => {
    const parent = BrowserWindow.fromWebContents(sender);
    if (!parent) return null;
    let path = commandFiles.get(sender);
    if (!path || saveAs) {
      const selection = await dialog.showSaveDialog(parent, {
        title: 'Save command file',
        defaultPath: path,
      });
      if (selection.canceled || !selection.filePath) return null;
      path = selection.filePath;
    }
    await writeFile(path, text, 'utf8');
    commandFiles.set(sender, path);
    return path;
  });

  ipcMain.handle('scripts:pointing-grids', async () => {
    const roots = [app.getPath('appData')];
    if (process.platform === 'darwin') roots.push('/Library/Application Support');
    else if (process.platform === 'win32') {
      if (process.env.ProgramData) roots.push(process.env.ProgramData);
    } else roots.push(app.getPath('home'), app.getAppPath());

    const builtIn = app.isPackaged
      ? join(process.resourcesPath, 'grids')
      : join(app.getAppPath(), 'src', 'renderer', 'Scripts', 'grids');
    const directories = [builtIn, ...roots.map((root) => join(root, 'STUIAdditions', 'Grids'))];
    const grids = new Map<string, string>();
    const warnings: string[] = [];
    for (const directory of new Set(directories)) {
      try {
        const entries = await readdir(directory, { withFileTypes: true });
        for (const entry of entries) {
          if (!entry.isFile() || !entry.name.endsWith('.dat')) continue;
          const path = join(directory, entry.name);
          try {
            grids.set(entry.name.slice(0, -4), await readFile(path, 'utf8'));
          } catch (error) {
            warnings.push(`Cannot read grid ${path}: ${(error as Error).message}`);
          }
        }
      } catch (error) {
        if (directory === builtIn || (error as NodeJS.ErrnoException).code !== 'ENOENT') {
          warnings.push(`Cannot list ${directory}: ${(error as Error).message}`);
        }
      }
    }
    return { files: [...grids].map(([name, text]) => ({ name, text })), warnings };
  });

  ipcMain.handle('scripts:create-pointing-data', async ({ sender }, date: string, header: string, simulation: boolean) => {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d$/.test(date)) {
      throw new Error('Invalid pointing data timestamp.');
    }
    const directory = join(app.getPath('documents'), 'ptdata');
    await mkdir(directory, { recursive: true });
    const stamp = process.platform === 'win32' ? date.replace(/:/g, '-') : date;
    const prefix = simulation ? 'ptdata_debug' : 'ptdata';
    const path = join(directory, `${prefix}_${stamp}.dat`);
    await writeFile(path, header, { flag: 'wx' });
    pointingFiles.set(sender, { path, simulation });
    return path;
  });

  ipcMain.handle('scripts:append-pointing-data', async ({ sender }, row: string, entry: number, star: number) => {
    const file = pointingFiles.get(sender);
    if (!file) throw new Error('No active pointing data file.');
    // Read the current object at write time, after the last correction.
    const keyword = tron.trackedKeywords.get('tcc.ObjName');
    const current = keyword?.isCurrent ? keyword.values[0] : undefined;
    const name = file.simulation ? 'Simulation' : String(current ?? '?').replace(/[\r\n]/g, ' ');
    const id = `entry ${entry} star ${star} ${name}`;
    await appendFile(file.path, `${row}  ! ${id}\n`, 'utf8');
    return id;
  });
}
