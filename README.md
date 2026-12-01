# Host Control

A small single-window Electron app: a status panel, three buttons (Start, Stop,
Status) and a footer with the public IP address. In version 1 all behaviour is
mocked. The point of this version is the structure, which later phases extend.

Built with Electron, TypeScript, plain HTML/CSS and Electron Forge (Vite
template).

## Run and build

Requires Node.js 22 or newer.

```sh
npm install
npm start        # run in development, with hot reload for the renderer
npm run make     # build the installer for the OS you are on, into out/make/
npm run lint     # oxlint + formatting check
npm run typecheck
```

`npm run make` only builds for the operating system it runs on:

| Target                | Built on | Output                                                 |
| --------------------- | -------- | ------------------------------------------------------ |
| Windows x64           | Windows  | `out/make/squirrel.windows/x64/HostControlSetup.exe`   |
| macOS (Apple Silicon) | macOS    | `out/make/*.dmg` and `out/make/zip/darwin/arm64/*.zip` |

To get both without owning both machines, use the GitHub Actions workflow in
`.github/workflows/build.yml`. It runs on every `v*` tag and on demand from the
Actions tab, and uploads both installers as build artifacts.

The installers are **not code-signed**. Windows SmartScreen and macOS
Gatekeeper will warn on first launch (on macOS: right-click the app, then
Open). Signing needs certificates and is out of scope for this version.

## Architecture

An Electron app is three pieces of code running in two kinds of process:

```
┌──────────────────────┐   ipcRenderer.invoke   ┌──────────────────────┐
│ Renderer process     │ ─────────────────────▶ │ Main process         │
│                      │                        │                      │
│  renderer.ts (page)  │                        │  main.ts             │
│       │ window.hostApi                        │  - host state        │
│  preload.ts (bridge) │ ◀───────────────────── │  - ipcMain.handle    │
└──────────────────────┘     returned value     └──────────────────────┘
```

| File                                             | Runs in                          | Responsibility                                                                                                |
| ------------------------------------------------ | -------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `src/main.ts`                                    | Main process (Node.js)           | Creates the window, owns the host state, answers IPC requests. The only place with full system access.        |
| `src/preload.ts`                                 | Renderer process, isolated world | Exposes `window.hostApi` through `contextBridge`. Each method is one `ipcRenderer.invoke` on a fixed channel. |
| `src/renderer.ts`, `index.html`, `src/index.css` | Renderer process (the web page)  | Calls `window.hostApi` and updates the DOM. No Node.js access.                                                |
| `src/shared/api.ts`                              | Imported by all three            | The contract: the `HostStatus` type, the `HostApi` interface and the channel names. Types and constants only. |

### IPC channels

| Channel          | `window.hostApi` method | Returns                    |
| ---------------- | ----------------------- | -------------------------- |
| `host:start`     | `start()`               | `'running'` \| `'stopped'` |
| `host:stop`      | `stop()`                | `'running'` \| `'stopped'` |
| `host:status`    | `status()`              | `'running'` \| `'stopped'` |
| `host:public-ip` | `publicIp()`            | IP address as a string     |

### Security settings

- `contextIsolation: true`: the page and the preload script do not share a
  JavaScript world, so the page cannot reach Electron internals.
- `nodeIntegration: false`: the page has no `require` or `process`.
- `sandbox: true`: the renderer runs in Chromium's OS sandbox.
- `ipcRenderer` is never exposed, only four fixed functions.
- A Content-Security-Policy in `index.html` allows only the app's own files.
- Electron Fuses in `forge.config.mts` switch off Node-style escape hatches in
  the packaged app.

## Replacing the mocks

All mock code is in one marked block in `src/main.ts`. Nothing in the preload
script or the renderer needs to change, because they only depend on the
`HostApi` contract.

**Host control.** Replace the bodies of `startHost`, `stopHost` and
`getHostStatus` with the real implementation and remove the `hostStatus`
variable if the real source of truth lives elsewhere. Keep the signatures: each
returns a `Promise<HostStatus>`. If a call can fail, throw; the renderer
already shows `Status: Error` when a promise rejects.

**Public IP.** Replace `getPublicIp` with a request made from the main process:

```ts
async function getPublicIp(): Promise<string> {
  const response = await fetch('https://checkip.amazonaws.com');
  if (!response.ok) throw new Error(`IP lookup failed: ${response.status}`);
  return (await response.text()).trim();
}
```

Doing this in main, not the renderer, keeps the page's Content-Security-Policy
strict: the page itself never talks to the network.

**Adding a new operation.** Add the channel name and method to
`src/shared/api.ts`, a handler in `registerIpcHandlers` in `src/main.ts`, and
one line in `src/preload.ts`. TypeScript will flag any of the three you miss.
