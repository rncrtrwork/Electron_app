/**
 * RENDERER
 *
 * Ordinary web-page code running in Chromium. It has no Node.js access: the
 * only way to reach the rest of the system is `window.hostApi`, which the
 * preload script exposes. All this file does is call that API and update the
 * DOM with the answer.
 */
import './index.css';
import type { HostStatus } from './shared/api';

const statusPanel = document.querySelector<HTMLElement>('#status')!;
const ipFooter = document.querySelector<HTMLElement>('#public-ip')!;
const buttons = [...document.querySelectorAll<HTMLButtonElement>('button')];

const STATUS_LABELS: Record<HostStatus, string> = {
  running: 'Running',
  stopped: 'Stopped',
};

/** Runs one API call that yields a status and shows the result. */
async function showStatus(request: () => Promise<HostStatus>) {
  // Calls are async, so block further clicks until this one has answered.
  for (const button of buttons) button.disabled = true;
  try {
    statusPanel.textContent = `Status: ${STATUS_LABELS[await request()]}`;
  } catch {
    statusPanel.textContent = 'Status: Error';
  } finally {
    for (const button of buttons) button.disabled = false;
  }
}

async function showPublicIp() {
  try {
    ipFooter.textContent = `Public IP: ${await window.hostApi.publicIp()}`;
  } catch {
    ipFooter.textContent = 'Public IP: unavailable';
  }
}

const onClick = (id: string, request: () => Promise<HostStatus>) =>
  document
    .querySelector(`#${id}`)!
    .addEventListener('click', () => showStatus(request));

onClick('start', () => window.hostApi.start());
onClick('stop', () => window.hostApi.stop());
onClick('refresh', () => window.hostApi.status());

// Initial paint: ask main for the current state instead of assuming it.
showStatus(() => window.hostApi.status());
showPublicIp();
