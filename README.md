# asbplayer-external-extension-template

A minimal [external extension](https://docs.asbplayer.dev/docs/guides/external-extensions)
that demonstrates how to integrate with [asbplayer](https://github.com/asbplayer/asbplayer) through its external
extension API.

## Getting started

1. Build the extension to `.output/chrome-mv3`:
   ```
   pnpm install && pnpm build
   ```
2. Load `.output/chrome-mv3` as an unpacked extension from your browser's extension manager.
3. Open the sample's popup, paste asbplayer's extension ID, and press **Connect**.
4. A badge should appear on the asbplayer extension button. Opening asbplayer's popup should show the approval dialog.
5. Approve the external extension from the popup.
6. Command buttons from the external extension should start working.

## Protocol

A connection is obtained using `browser.runtime.connect(<asbplayer extension ID>)` with port name
`asbplayer-external-v1`. Frames sent over the port are JSON-RPC 2.0, with one response per request.

| Direction                      | Frame                                                                                     |
| ------------------------------ | ----------------------------------------------------------------------------------------- |
| external extension → asbplayer | `{ jsonrpc: '2.0', id, method: 'initialize', params: { name?, version? } }`               |
| external extension → asbplayer | `{ jsonrpc: '2.0', id, method: 'approval-state', params: {} }`                            |
| external extension → asbplayer | `{ jsonrpc: '2.0', id, method: <command>, params }` (see `entrypoints/popup/protocol.ts`) |
| asbplayer → external extension | `{ jsonrpc: '2.0', id, result }` or `{ jsonrpc: '2.0', id, error }`                       |

The [guide](https://docs.asbplayer.dev/docs/guides/external-extensions) covers initialization and approval.
The [reference](https://docs.asbplayer.dev/docs/reference/external-api) lists the commands.

This copy of the protocol tracks asbplayer 1.24. `get-playback-state`, added in 1.25, is not part of the sample.

## Building

```sh
pnpm install   # install deps
pnpm build     # bundle to .output/chrome-mv3
pnpm compile   # typecheck
pnpm dev       # start wxt hotswap server
```

## Testing

Playwright tests run the built popup against a real asbplayer extension and exercise every button,
including the real approval flow in asbplayer's popup. No Anki setup is required.

```sh
pnpm exec playwright install chromium   # once
pnpm test:e2e
```

By default the tests download the pinned asbplayer 1.24.0 CRX and cache it under
`.cache/asbplayer`. Point them at a local build instead:

```sh
ASBPLAYER_CRX=/abs/path/asbplayer.crx pnpm test:e2e
ASBPLAYER_EXTENSION_DIR=/abs/path/to/unpacked pnpm test:e2e
```

Set `ASBPLAYER_CRX_SHA256` to verify a local CRX. Set `ASBPLAYER_POPUP_PATH` if a snapshot build
renames the popup HTML. Tests build to `.output-e2e` so `.output` is left alone. They also turn off
asbplayer's streaming recording and screenshot capture so mining is fast and deterministic.
`E2E_TRACE=1` records traces for failures. The suite runs in CI on Linux and macOS.

Behavior changes in asbplayer will fail these tests. Update the tests when the change is intended.

## Licensing

The sample is released under the [Unlicense](UNLICENSE). Copying and redistribution
require no notice.
