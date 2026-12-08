// SPDX-License-Identifier: Unlicense

import { expect, type Page } from '@playwright/test';
import type { GetBoundMediaResult } from '../../entrypoints/popup/protocol';
import { asbplayerPopupPath } from './constants';
import type { Harness } from './fixtures';

export async function logText(page: Page): Promise<string> {
    return (await page.locator('#log').textContent()) ?? '';
}

export async function clickAndExpectNewLog(
    page: Page,
    selector: string,
    expected: string | RegExp,
    timeout = 10_000
): Promise<string> {
    const before = await logText(page);
    await page.locator(selector).click();
    const matches = (suffix: string) =>
        typeof expected === 'string' ? suffix.includes(expected) : expected.test(suffix);

    await expect.poll(async () => matches((await logText(page)).slice(before.length)), { timeout }).toBe(true);

    return (await logText(page)).slice(before.length);
}

/** Clicks Get bound media and returns the parsed JSON response logged by the sample. */
export async function getBoundMedia(page: Page): Promise<GetBoundMediaResult> {
    const before = await logText(page);
    await page.locator('#get-bound-media').click();

    await expect
        .poll(async () => (await logText(page)).slice(before.length).includes('{"media":'), { timeout: 10_000 })
        .toBe(true);

    const suffix = (await logText(page)).slice(before.length);
    const line = suffix.split('\n').find((entry) => entry.includes('{"media":'));

    if (line === undefined) {
        throw new Error(`No bound media JSON in log:\n${suffix}`);
    }

    return JSON.parse(line.slice(line.indexOf('{'))) as GetBoundMediaResult;
}

export async function ensureVideoBound(page: Page): Promise<void> {
    await expect
        .poll(
            async () => {
                const media = await getBoundMedia(page);
                return media.media.some((entry) => entry.type === 'streaming');
            },
            { timeout: 20_000, intervals: [250, 500, 1000] }
        )
        .toBe(true);
}

function hasSampleSrt(media: GetBoundMediaResult): boolean {
    return media.media.some((entry) => entry.loadedSubtitles.some((track) => track.fileName === 'sample.srt'));
}

export async function ensureSubtitlesLoaded(page: Page): Promise<void> {
    if (hasSampleSrt(await getBoundMedia(page))) {
        return;
    }

    await page.locator('#load-subtitles').click();

    await expect
        .poll(
            async () => {
                return hasSampleSrt(await getBoundMedia(page));
            },
            { timeout: 15_000, intervals: [250, 500, 1000] }
        )
        .toBe(true);
}

export async function ensurePlayheadInCue(videoPage: Page): Promise<void> {
    await videoPage.evaluate(() => {
        const video = document.querySelector('video');

        if (video instanceof HTMLVideoElement) {
            video.pause();
            video.currentTime = 1;
        }
    });

    await videoPage.waitForFunction(() => {
        const video = document.querySelector('video');
        return video instanceof HTMLVideoElement && video.currentTime >= 0.5 && video.currentTime < 5;
    });
}

export async function mineSubtitle(page: Page, videoPage: Page): Promise<string> {
    await ensureSubtitlesLoaded(page);
    await ensurePlayheadInCue(videoPage);
    return clickAndExpectNewLog(page, '#mine-subtitle', 'mine-subtitle published: true', 20_000);
}

export async function openAsbplayerPopup(harness: Harness): Promise<Page> {
    const popup = await harness.context.newPage();
    await popup.goto(`chrome-extension://${harness.asbplayerId}/${asbplayerPopupPath}`);
    return popup;
}

export async function showExternalExtensions(popup: Page, sampleId: string): Promise<void> {
    const idText = popup.getByText(sampleId, { exact: true }).first();

    if (await idText.isVisible().catch(() => false)) {
        return;
    }

    // asbplayer's UI language follows its saved settings, so locate the subview by its icon.
    const button = popup.locator('button:has(svg[data-testid="ExtensionIcon"])').first();

    if (await button.isVisible().catch(() => false)) {
        await button.click();
    }

    await expect(idText).toBeVisible();
}

export async function approveSample(harness: Harness): Promise<void> {
    const popup = await openAsbplayerPopup(harness);

    try {
        await showExternalExtensions(popup, harness.sampleId);

        const pending = popup.getByRole('alert').filter({ hasText: harness.sampleId });
        await expect(pending).toBeVisible();

        // The approval button switches to a confirmation label after the first click. Do not use
        // the label text: asbplayer's UI language is independent of the browser locale. The ID
        // links in the same alert are buttons too, so select by the approval icon.
        const approve = pending.locator('button:has(svg[data-testid="LinkIcon"])').first();
        const approveLabel = (await approve.textContent()) ?? '';
        await approve.click();
        await expect.poll(() => approve.textContent()).not.toBe(approveLabel);
        await approve.click();

        await expect(harness.samplePage.locator('#status')).toHaveText('Approved', { timeout: 10_000 });
    } finally {
        await popup.close();
    }
}

export async function connectAndApprove(harness: Harness): Promise<void> {
    await harness.samplePage.locator('#extension-id').fill(harness.asbplayerId);
    await harness.samplePage.locator('#connect').click();
    await expect(harness.samplePage.locator('#status')).toHaveText('Awaiting approval...');
    await approveSample(harness);
    await ensureVideoBound(harness.samplePage);
}
