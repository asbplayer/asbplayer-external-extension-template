// SPDX-License-Identifier: Unlicense

import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: './tests/e2e',
    globalSetup: './tests/e2e/global-setup.ts',
    timeout: 30_000,
    expect: { timeout: 10_000 },
    globalTimeout: 180_000,
    workers: 1,
    fullyParallel: false,
    retries: 0,
    reporter: [['list'], ['html', { open: 'never' }]],
    use: {
        baseURL: 'http://127.0.0.1:4173',
        locale: 'en-US',
        screenshot: 'only-on-failure',
        video: 'off',
    },
    webServer: {
        command: 'node tests/e2e/serve.mjs',
        url: 'http://127.0.0.1:4173/video.html',
        reuseExistingServer: process.env.CI === undefined,
        timeout: 30_000,
    },
});
