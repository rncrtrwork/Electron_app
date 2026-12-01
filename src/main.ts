/**
 * MAIN PROCESS
 *
 * The one Node.js process that owns the app: it creates windows and is the
 * only place with full access to the operating system. All host state and all
 * privileged work live here. The renderer never touches any of it directly;
 * it can only ask, through the IPC handlers registered below.
 */
import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'node:path';
import started from 'electron-squirrel-startup';
import { Channels, type HostStatus } from './shared/api';

// Squirrel (the Windows installer) launches the app briefly during
// install/uninstall to manage shortcuts. Quit straight away in that case.
if (started) {
  app.quit();
}

// --- Mocks (version 1) ------------------------------------------------------
// Everything fake is in this block. The next phase replaces these functions
// with real host control and a real IP lookup; nothing else needs to change.

let hostStatus: HostStatus = 'stopped';

// 203.0.113.0/24 is reserved for documentation, so it is never a real host.
const MOCK_PUBLIC_IP = '203.0.113.42';

async function startHost(): Promise<HostStatus> {
  hostStatus = 'running';
  return hostStatus;
}

async function stopHost(): Promise<HostStatus> {
  hostStatus = 'stopped';
  return hostStatus;
}

async function getHostStatus(): Promise<HostStatus> {
  return hostStatus;
}

async function getPublicIp(): Promise<string> {
  return MOCK_PUBLIC_IP;
}

// --- IPC --------------------------------------------------------------------
// `ipcMain.handle` pairs with `ipcRenderer.invoke` in the preload script: the
// value returned here becomes the resolved value of the renderer's promise.

function registerIpcHandlers() {
  ipcMain.handle(Channels.start, () => startHost());
  ipcMain.handle(Channels.stop, () => stopHost());
  ipcMain.handle(Channels.status, () => getHostStatus());
  ipcMain.handle(Channels.publicIp, () => getPublicIp());
}

// --- Window -----------------------------------------------------------------

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 640,
    height: 480,
    webPreferences: {
      // The preload script is the only bridge between this process and the page.
      preload: path.join(__dirname, 'preload.cjs'),
      // The page gets its own JavaScript world, separate from the preload's.
      contextIsolation: true,
      // The page has no `require`, `process` or other Node APIs.
      nodeIntegration: false,
      // The renderer runs inside Chromium's OS-level sandbox.
      sandbox: true,
    },
  });

  // Forge's Vite plugin defines these globals: a dev-server URL under
  // `npm start`, and the path of the built HTML file in a packaged app.
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
    );
  }
}

// Electron APIs such as BrowserWindow are only usable once the app is ready.
app.whenReady().then(() => {
  // Register handlers before any window exists, so the page can never call a
  // channel that is not there yet.
  registerIpcHandlers();
  createWindow();

  // macOS: clicking the dock icon with no windows open should reopen one.
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// Quit when the last window closes, except on macOS, where apps normally stay
// active until the user quits with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
