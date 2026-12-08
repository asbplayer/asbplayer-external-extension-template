---
name: Adding RPC support
description: Add or update an asbplayer external API method in this sample extension, including protocol types, popup wiring, documentation, and Playwright coverage.
---

# Adding RPC support

Use this when asbplayer adds, changes, or removes an external API method.

## Source of truth

Read `external-api/openrpc.json` from the asbplayer release tag this repo tracks. Read the release notes for the version-added note. Do not use `main` to decide what is released. Do not add a method from an unreleased version unless the user asks.

The tracked version is stated in `entrypoints/popup/protocol.ts` and `README.md`.

## Workflow

### 1. Protocol types

Edit `entrypoints/popup/protocol.ts`.

- Add params and result interfaces that match the schema exactly.
- Use `readonly` fields.
- Use `Record<string, never>` for empty params.
- Keep optional fields optional.
- Register the method in `MethodParams` and `MethodResults`.
- Quote keys that contain `-` or `.`.
- Add constants or enums when the schema has fixed values.
- Update the version note in the header when the tracked release changes.

Example registration:

```ts
export interface GetFooParams {}

export interface GetFooResult {
    readonly value: string;
}

// MethodParams
readonly 'get-foo': GetFooParams;

// MethodResults
readonly 'get-foo': GetFooResult;
```

### 2. Popup wiring

Edit `entrypoints/popup/index.html` and `entrypoints/popup/main.ts`.

- Add a button with an id.
- Query the button.
- Add it to `commandButtons` when it requires approval.
- Handle probes that work before approval separately, as `client-info` does. Keep their disabled state in `setStatus`.
- Call `sendRequest` with typed params.
- Log a compact result. Never log base64 media.
- Log enough to prove the call worked. A count or an id is usually enough.

Example handler:

```ts
const getFooButton = document.querySelector<HTMLButtonElement>('#get-foo')!;

getFooButton.addEventListener('click', async () => {
    const result = await sendRequest('get-foo', {});

    if (result !== undefined) {
        log(`Foo: ${result.value}`);
    }
});
```

### 3. Tests

Edit `tests/e2e/popup.spec.ts` and, when needed, `tests/e2e/helpers.ts`.

- Add one test for the button.
- Assert the RPC effect, not only the log text.
- Use `get-bound-media` to confirm media binding.
- Use the video page to confirm seek behavior.
- Use `get-mining-history` content to confirm mining.
- Create missing preconditions in the test so `--grep` works.
- Keep approval in `beforeAll`.
- Do not seed approval.
- Do not read asbplayer storage for assertions. Test configuration such as disabling recording is allowed.
- Use `ASBPLAYER_EXTENSION_DIR` or `ASBPLAYER_CRX` when validating a local asbplayer snapshot.

Install Chromium once with `pnpm exec playwright install chromium`.

### 4. Documentation

Edit `README.md`.

- Update the protocol version note.
- Mention the method only if the sample implements it.
- Keep prose terse. No em-dashes, no semicolons.

## Verification

```sh
pnpm compile
pnpm build
pnpm test:e2e
```

Run a local snapshot check when the method is new:

```sh
ASBPLAYER_EXTENSION_DIR=/abs/path/to/unpacked pnpm test:e2e
```

Confirm `.output/chrome-mv3/manifest.json` has no `key`. Test builds go to `.output-e2e`.

## Pitfalls

- `main` has unreleased methods. Check the release tag.
- The sample's request timeout is 5 seconds.
- `lastMedia` is set by `get-bound-media`. Any test that needs media must fetch it first.
- Log entries can contain large base64 media. Summarize instead.
- asbplayer's popup language follows its settings, not `--lang`. Use icon and role selectors.
- asbplayer records audio and screenshots by default. The test fixture disables both before opening the video tab.
- The test build uses a manifest key. A normal build must stay keyless.
- The fixture video must be seekable. The fixture server sends `Content-Length` and handles byte ranges.

## Conventions

- 4 spaces, 120 columns.
- SPDX header on new source files.
- No comments that restate code.
- No em-dashes or semicolons in prose.
