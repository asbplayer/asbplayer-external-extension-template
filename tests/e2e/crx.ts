// SPDX-License-Identifier: Unlicense

import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import * as path from 'node:path';
import { unzipSync } from 'fflate';

const crxMagic = 'Cr24';
const crxVersion = 3;
const headerOffset = 12;

/**
 * Extracts a CRX3 file as an unpacked extension directory. CRX3 is a small binary header followed
 * by a plain ZIP payload.
 */
export async function extractCrx(crxPath: string, destination: string): Promise<void> {
    const crx = await readFile(crxPath);

    if (crx.subarray(0, 4).toString() !== crxMagic) {
        throw new Error(`${crxPath} is not a CRX file`);
    }

    const version = crx.readUInt32LE(4);

    if (version !== crxVersion) {
        throw new Error(`Unsupported CRX version ${version} in ${crxPath}; expected ${crxVersion}`);
    }

    const headerLength = crx.readUInt32LE(8);
    const files = unzipSync(crx.subarray(headerOffset + headerLength));

    await rm(destination, { recursive: true, force: true });
    await mkdir(destination, { recursive: true });

    for (const [name, bytes] of Object.entries(files)) {
        const target = path.resolve(destination, name);

        if (!target.startsWith(`${destination}${path.sep}`)) {
            throw new Error(`Refusing to extract ${name} outside ${destination}`);
        }

        if (name.endsWith('/')) {
            await mkdir(target, { recursive: true });
            continue;
        }

        await mkdir(path.dirname(target), { recursive: true });
        await writeFile(target, bytes);
    }
}
