/**
 * The contract between the three Electron processes.
 *
 * This file is imported by main, preload and renderer, so it must stay free of
 * Node and Electron imports: only types and plain constants live here.
 */

export type HostStatus = 'running' | 'stopped';

/** IPC channel names. Main handles them, preload invokes them. */
export const Channels = {
  start: 'host:start',
  stop: 'host:stop',
  status: 'host:status',
  publicIp: 'host:public-ip',
} as const;

/**
 * The API the renderer sees as `window.hostApi`.
 * Every call crosses a process boundary, so every method is async.
 */
export interface HostApi {
  /** Starts the host and resolves with the resulting status. */
  start(): Promise<HostStatus>;
  /** Stops the host and resolves with the resulting status. */
  stop(): Promise<HostStatus>;
  /** Resolves with the current status without changing it. */
  status(): Promise<HostStatus>;
  /** Resolves with the host's public IP address. */
  publicIp(): Promise<string>;
}

declare global {
  interface Window {
    hostApi: HostApi;
  }
}
