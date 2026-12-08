// SPDX-License-Identifier: Unlicense

import { chromium, test as base, type BrowserContext, type Page, type Worker } from '@playwright/test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import {
    asbplayerCrxFileName,
    asbplayerVersion,
    fixtureOrigin,
    repoRoot,
    sampleExtensionDir,
    sampleKey,
} from './constants';
import { extractCrx } from './crx';
import { extensionIdFromKey } from './extension-id';

interface AsbplayerManifest {
    version?: string;
    key?: string;
    background?: { service_worker?: string };
}

export interface Harness {
    context: BrowserContext;
    samplePage: Page;
    videoPage: Page;
    sampleId: string;
    asbplayerId: string;
    asbplayerVersion: string;
}

async function readManifest(directory: string): Promise<AsbplayerManifest> {
    return JSON.parse(await readFile(path.join(directory, 'manifest.json'), 'utf8')) as AsbplayerManifest;
}

async function resolveAsbplayerDirectory(): Promise<{
    directory: string;
    source: string;
    cleanup: () => Promise<void>;
}> {
    const localDirectory = process.env.ASBPLAYER_EXTENSION_DIR;

    if (localDirectory !== undefined) {
        const resolved = path.resolve(localDirectory);
        return { directory: resolved, source: resolved, cleanup: async () => {} };
    }

    const localCrx = process.env.ASBPLAYER_CRX;
    const crxPath =
        localCrx !== undefined
            ? path.resolve(localCrx)
            : path.join(repoRoot, '.cache', 'asbplayer', asbplayerVersion, asbplayerCrxFileName);
    const directory = await mkdtemp(path.join(tmpdir(), 'asbplayer-extension-'));
    await extractCrx(crxPath, directory);
    return { directory, source: crxPath, cleanup: () => rm(directory, { recursive: true, force: true }) };
}

async function findAsbplayerServiceWorker(
    context: BrowserContext,
    serviceWorkerPath: string,
    timeoutMs: number
): Promise<Worker | undefined> {
    const normalizedPath = serviceWorkerPath.replace(/^\/+/, '');
    const matches = () =>
        context.serviceWorkers().filter((worker) => {
            const url = worker.url().split('?')[0] ?? '';
            return url.startsWith('chrome-extension://') && url.endsWith(`/${normalizedPath}`);
        });
    const deadline = Date.now() + timeoutMs;

    while (Date.now() < deadline) {
        const found = matches();

        if (found.length > 1) {
            throw new Error(
                `Expected one asbplayer service worker, found ${found.length}: ${found.map((w) => w.url()).join(', ')}`
            );
        }

        if (found.length === 1) {
            return found[0];
        }

        await new Promise((resolve) => setTimeout(resolve, 200));
    }

    return undefined;
}

async function resolveAsbplayerId(
    context: BrowserContext,
    manifest: AsbplayerManifest
): Promise<{ id: string; serviceWorkerUrl: string | undefined }> {
    const serviceWorkerPath = manifest.background?.service_worker;

    if (serviceWorkerPath === undefined) {
        throw new Error('asbplayer manifest has no background.service_worker');
    }

    const expectedId = manifest.key !== undefined ? extensionIdFromKey(manifest.key) : undefined;
    const worker = await findAsbplayerServiceWorker(
        context,
        serviceWorkerPath,
        expectedId === undefined ? 20_000 : 5_000
    );

    if (worker !== undefined) {
        const id = new URL(worker.url()).host;

        if (expectedId !== undefined && id !== expectedId) {
            throw new Error(`asbplayer ID mismatch: manifest key gives ${expectedId}, service worker gives ${id}`);
        }

        return { id, serviceWorkerUrl: worker.url() };
    }

    if (expectedId === undefined) {
        const workers = context.serviceWorkers().map((w) => w.url());
        throw new Error(
            `asbplayer service worker not found and the build has no manifest key. Service workers: ${
                workers.length === 0 ? '(none)' : workers.join(', ')
            }`
        );
    }

    return { id: expectedId, serviceWorkerUrl: undefined };
}

async function openPage(context: BrowserContext, url: string): Promise<Page> {
    const page = await context.newPage();
    await page.goto(url);
    return page;
}

export const test = base.extend<{}, { harness: Harness }>({
    harness: [
        async ({}, use) => {
            const sampleDirectory = path.join(repoRoot, sampleExtensionDir);
            const sampleManifest = await readManifest(sampleDirectory);

            if (sampleManifest.key !== sampleKey) {
                throw new Error('Test build is missing the sample key. Run pnpm test:e2e from the repo root.');
            }

            const sampleId = extensionIdFromKey(sampleKey);
            const asbplayer = await resolveAsbplayerDirectory();
            const profileDirectory = await mkdtemp(path.join(tmpdir(), 'asbplayer-e2e-profile-'));
            let context: BrowserContext | undefined;
            let samplePage: Page | undefined;
            let videoPage: Page | undefined;

            try {
                const asbplayerManifest = await readManifest(asbplayer.directory);
                context = await chromium.launchPersistentContext(profileDirectory, {
                    channel: 'chromium',
                    headless: process.env.E2E_HEADED !== '1',
                    locale: 'en-US',
                    viewport: { width: 480, height: 800 },
                    args: [
                        `--lang=en-US`,
                        `--disable-extensions-except=${sampleDirectory},${asbplayer.directory}`,
                        `--load-extension=${sampleDirectory},${asbplayer.directory}`,
                    ],
                });

                const { id: asbplayerId, serviceWorkerUrl } = await resolveAsbplayerId(context, asbplayerManifest);
                const asbplayerVersion = asbplayerManifest.version ?? 'unknown';

                console.log(`[e2e] asbplayer ${asbplayerVersion} from ${asbplayer.source}`);
                const serviceWorkerSource = serviceWorkerUrl === undefined ? 'manifest key' : serviceWorkerUrl;
                console.log(`[e2e] asbplayer id: ${asbplayerId} (${serviceWorkerSource})`);
                console.log(`[e2e] sample id: ${sampleId}`);

                // Recording and screenshots are on by default and would make mining wait on tab
                // capture in headless. Configure asbplayer the way a user would, before any tab binds.
                const settingsPage = await context.newPage();
                await settingsPage.goto(`chrome-extension://${asbplayerId}/popup-ui.html`);
                await settingsPage.evaluate(async () => {
                    await chrome.storage.local.set({
                        streamingRecordMedia: false,
                        streamingTakeScreenshot: false,
                    });
                });
                await settingsPage.close();

                videoPage = await openPage(context, `${fixtureOrigin}/video.html`);
                await videoPage.waitForFunction(() => {
                    const video = document.querySelector('video');
                    return video instanceof HTMLVideoElement && video.readyState >= 1;
                });
                await videoPage.waitForFunction(
                    () => {
                        const video = document.querySelector('video');
                        return (
                            video instanceof HTMLVideoElement &&
                            Number.isFinite(video.duration) &&
                            video.duration > 30
                        );
                    },
                    undefined,
                    { timeout: 15_000 }
                );

                samplePage = await openPage(context, `chrome-extension://${sampleId}/popup.html`);
                await samplePage.locator('#status').waitFor();

                await use({ context, samplePage, videoPage, sampleId, asbplayerId, asbplayerVersion });
            } finally {
                await videoPage?.close().catch(() => {});
                await samplePage?.close().catch(() => {});
                await context?.close().catch(() => {});
                await asbplayer.cleanup().catch(() => {});
                await rm(profileDirectory, { recursive: true, force: true }).catch(() => {});
            }
        },
        { scope: 'worker' },
    ],
});

export { expect } from '@playwright/test';
