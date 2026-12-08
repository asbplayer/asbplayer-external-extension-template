import { defineConfig } from 'wxt';

export default defineConfig({
    // Tests build to a separate directory so the keyed test build never replaces the normal one.
    outDir: process.env.E2E_OUT_DIR ?? '.output',
    manifest: {
        name: 'asbplayer sample companion',
        description: "Sample external extension demonstrating asbplayer's external extension API",
        permissions: ['storage'],
        // The public key fixes the unpacked extension ID so tests can open the popup by URL.
        ...(process.env.E2E_SAMPLE_KEY !== undefined ? { key: process.env.E2E_SAMPLE_KEY } : {}),
    },
});
