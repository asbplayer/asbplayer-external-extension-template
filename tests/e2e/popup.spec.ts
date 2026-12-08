// SPDX-License-Identifier: Unlicense

import { expect, test } from './fixtures';
import type { Page, TestInfo } from '@playwright/test';
import {
    clickAndExpectNewLog,
    connectAndApprove,
    ensureSubtitlesLoaded,
    getBoundMedia,
    logText,
    mineSubtitle,
} from './helpers';

async function attachScreenshot(testInfo: TestInfo, name: string, page: Page): Promise<void> {
    try {
        await testInfo.attach(name, { body: await page.screenshot(), contentType: 'image/png' });
    } catch {
        // The page may already be gone. A missing screenshot must not fail the teardown.
    }
}

test.beforeAll(async ({ harness }) => {
    await connectAndApprove(harness);
});

test.beforeEach(async ({ harness }) => {
    if (process.env.E2E_TRACE === '1') {
        await harness.context.tracing.start({ screenshots: true, snapshots: true });
    }
});

test.afterEach(async ({ harness }, testInfo) => {
    const failed = testInfo.status !== testInfo.expectedStatus;

    if (process.env.E2E_TRACE === '1') {
        const tracePath = testInfo.outputPath('trace.zip');

        try {
            await harness.context.tracing.stop(failed ? { path: tracePath } : undefined);

            if (failed) {
                await testInfo.attach('trace', { path: tracePath, contentType: 'application/zip' });
            }
        } catch {
            // Tracing is diagnostic only.
        }
    }

    if (!failed) {
        return;
    }

    await attachScreenshot(testInfo, 'sample-popup', harness.samplePage);
    await attachScreenshot(testInfo, 'video', harness.videoPage);
});

test('approves the sample through asbplayer popup', async ({ harness }) => {
    await expect(harness.samplePage.locator('#status')).toHaveText('Approved');
    await expect(harness.samplePage.locator('#log')).toContainText('Approved. Commands can now be sent.');

    const media = await getBoundMedia(harness.samplePage);
    expect(media.media.length).toBeGreaterThan(0);
});

test('gets bound media', async ({ harness }) => {
    const media = await getBoundMedia(harness.samplePage);
    const streaming = media.media.filter((entry) => entry.type === 'streaming');

    expect(streaming).toHaveLength(1);
    expect(streaming[0]?.loadedSubtitles).toEqual([]);
});

test('loads sample subtitles', async ({ harness }) => {
    const before = await getBoundMedia(harness.samplePage);
    expect(before.media.some((entry) => entry.loadedSubtitles.some((track) => track.fileName === 'sample.srt'))).toBe(
        false
    );

    await clickAndExpectNewLog(harness.samplePage, '#load-subtitles', 'Requested load of sample.srt.');

    await expect
        .poll(
            async () => {
                const media = await getBoundMedia(harness.samplePage);
                return media.media.some((entry) =>
                    entry.loadedSubtitles.some((track) => track.fileName === 'sample.srt')
                );
            },
            { timeout: 15_000, intervals: [250, 500, 1000] }
        )
        .toBe(true);
});

test('gets subtitles', async ({ harness }) => {
    await ensureSubtitlesLoaded(harness.samplePage);

    const suffix = await clickAndExpectNewLog(harness.samplePage, '#get-subtitles', 'Subtitles: 1 cue(s).', 15_000);

    expect(suffix).toContain('[track 0] 0-5000ms ねこ');
});

test('mines a subtitle', async ({ harness }) => {
    const suffix = await mineSubtitle(harness.samplePage, harness.videoPage);

    expect(suffix).toContain('mine-subtitle published: true');
});

test('seeks to 30s', async ({ harness }) => {
    await clickAndExpectNewLog(harness.samplePage, '#seek-timestamp', 'Requested seek to 30s.');

    await expect
        .poll(
            () =>
                harness.videoPage.evaluate(() => {
                    const video = document.querySelector('video');
                    return video instanceof HTMLVideoElement ? video.currentTime : 0;
                }),
            { timeout: 15_000 }
        )
        .toBeGreaterThanOrEqual(29.5);
});

test('gets mining history', async ({ harness }) => {
    let suffix = await clickAndExpectNewLog(
        harness.samplePage,
        '#get-mining-history',
        /Mining history: \d+ card\(s\)\./,
        15_000
    );

    if (!/Mining history: [1-9]\d* card\(s\)\./.test(suffix)) {
        await mineSubtitle(harness.samplePage, harness.videoPage);
        suffix = await clickAndExpectNewLog(
            harness.samplePage,
            '#get-mining-history',
            /Mining history: [1-9]\d* card\(s\)\./,
            15_000
        );
    }

    await expect.poll(() => logText(harness.samplePage)).toMatch(/\[track 0\] ねこ/);
    expect(suffix).toMatch(
        /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12} \[track 0\] ねこ/
    );
});

test('initializes again', async ({ harness }) => {
    await clickAndExpectNewLog(harness.samplePage, '#initialize', 'Sending initialize...');

    // The sample's request timeout is 5s. Waiting past it proves the request was answered.
    await harness.samplePage.waitForTimeout(5_500);

    const log = await logText(harness.samplePage);
    expect(log).not.toContain('initialize failed');
    expect(log).not.toContain('<no response: initialize>');
    await expect(harness.samplePage.locator('#status')).toHaveText('Approved');
});

test('gets client info', async ({ harness }) => {
    const suffix = await clickAndExpectNewLog(harness.samplePage, '#client-info', 'Protocols: jsonrpc-2.0');

    expect(suffix).toContain('Protocols: jsonrpc-2.0');
});

test('disconnects', async ({ harness }) => {
    await harness.samplePage.locator('#disconnect').click();
    await expect(harness.samplePage.locator('#status')).toHaveText('Not connected');
    await expect(harness.samplePage.locator('#get-bound-media')).toBeDisabled();
    await expect(harness.samplePage.locator('#client-info')).toBeDisabled();
});
