/**
 * PRELOAD SCRIPT
 *
 * Runs inside the renderer process, before the page's own scripts, with access
 * to a small set of Electron APIs. Because `contextIsolation` is on, it lives
 * in a separate JavaScript world from the page: the only way to hand anything
 * to the page is `contextBridge`.
 *
 * `ipcRenderer` itself is deliberately not exposed. The page gets four fixed
 * functions and cannot send a message on any other channel.
 */
import { contextBridge, ipcRenderer } from 'electron';
import { Channels, type HostApi } from './shared/api';

const hostApi: HostApi = {
  start: () => ipcRenderer.invoke(Channels.start),
  stop: () => ipcRenderer.invoke(Channels.stop),
  status: () => ipcRenderer.invoke(Channels.status),
  publicIp: () => ipcRenderer.invoke(Channels.publicIp),
};

// Makes the object available to the page as `window.hostApi`.
contextBridge.exposeInMainWorld('hostApi', hostApi);
