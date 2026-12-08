// SPDX-License-Identifier: Unlicense

import { createHash } from 'node:crypto';

/** Chrome derives an unpacked extension ID from the manifest public key. */
export function extensionIdFromKey(base64Key: string): string {
    const hex = createHash('sha256').update(Buffer.from(base64Key, 'base64')).digest('hex').slice(0, 32);
    return [...hex].map((digit) => String.fromCharCode(0x61 + parseInt(digit, 16))).join('');
}
