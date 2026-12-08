// SPDX-License-Identifier: Unlicense

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import * as path from 'node:path';
import {
    asbplayerCrxFileName,
    asbplayerCrxSha256,
    asbplayerCrxUrl,
    asbplayerVersion,
    repoRoot,
    sampleKey,
    sampleOutDir,
} from './constants';

const cacheDir = path.join(repoRoot, '.cache', 'asbplayer', asbplayerVersion);
const cachedCrx = path.join(cacheDir, asbplayerCrxFileName);

async function exists(file: string): Promise<boolean> {
    try {
        await access(file);
        return true;
    } catch {
        return false;
    }
}

async function sha256(file: string): Promise<string> {
    return createHash('sha256').update(await readFile(file)).digest('hex');
}

async function download(): Promise<void> {
    await mkdir(cacheDir, { recursive: true });
    const response = await fetch(asbplayerCrxUrl);

    if (!response.ok) {
        throw new Error(`Failed to download ${asbplayerCrxUrl}: HTTP ${response.status}`);
    }

    await writeFile(cachedCrx, Buffer.from(await response.arrayBuffer()));
}

async function ensureAsbplayerCrx(): Promise<void> {
    if (process.env.ASBPLAYER_EXTENSION_DIR !== undefined) {
        return;
    }

    const localCrx = process.env.ASBPLAYER_CRX;

    if (localCrx !== undefined) {
        if (!(await exists(localCrx))) {
            throw new Error(`ASBPLAYER_CRX does not exist: ${localCrx}`);
        }

        const expected = process.env.ASBPLAYER_CRX_SHA256;

        if (expected !== undefined && (await sha256(localCrx)) !== expected) {
            throw new Error(`ASBPLAYER_CRX_SHA256 does not match ${localCrx}`);
        }

        return;
    }

    if (!(await exists(cachedCrx))) {
        await download();
    }

    let actual = await sha256(cachedCrx);

    if (actual !== asbplayerCrxSha256) {
        await download();
        actual = await sha256(cachedCrx);

        if (actual !== asbplayerCrxSha256) {
            throw new Error(
                `asbplayer CRX checksum mismatch: expected ${asbplayerCrxSha256}, got ${actual}. ` +
                    `Delete ${cachedCrx} and retry.`
            );
        }
    }
}

export default async function globalSetup(): Promise<void> {
    execFileSync('pnpm', ['build'], {
        cwd: repoRoot,
        env: { ...process.env, E2E_SAMPLE_KEY: sampleKey, E2E_OUT_DIR: sampleOutDir },
        stdio: 'inherit',
    });

    await ensureAsbplayerCrx();

    console.log(`[e2e] sample build: ${path.join(repoRoot, sampleOutDir, 'chrome-mv3')}`);

    if (process.env.ASBPLAYER_EXTENSION_DIR !== undefined) {
        console.log(`[e2e] asbplayer source: ${process.env.ASBPLAYER_EXTENSION_DIR}`);
    } else {
        console.log(`[e2e] asbplayer source: ${process.env.ASBPLAYER_CRX ?? cachedCrx}`);
    }
}
