// SPDX-License-Identifier: Unlicense

export const repoRoot = process.cwd();

export const sampleOutDir = '.output-e2e';
export const sampleExtensionDir = `${sampleOutDir}/chrome-mv3`;

// Throwaway public key. It only fixes the unpacked extension ID during tests. No private key is
// kept or used.
export const sampleKey =
    'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA8boYr7CW+U+aznQRp1JikStBKqOZJ97jJ4KDN5NNe53kp6' +
    'zwvAV1JXxvhi21L16+sMLhC/cgGCxQbKQy+9zR02GImpedINxgNRI1NFMfPEeqFeZj6knXAs0Ia13jWD/Z2ynew4Ik' +
    'pqSCi32Lje+NnDgWuWy7BgcHYJy3BLhkuaXLPgU+z8TG3Z/u6rMDDeZidj9sbDwcoCo2ExoKsUZV86N8rb66wLN1T/' +
    'EJx7q/tk/v1vopqIipIcPe8aIQJfwFu3b8oIew174X8T1oSyTI1uhMU39baxrA47wKBxY/DCSPo3hIHjitLrhHMJLR' +
    'kAPtJYBiMBeDLEUmIH8PNZbVeQIDAQAB';

export const fixtureOrigin = 'http://127.0.0.1:4173';

export const asbplayerVersion = '1.24.0';
export const asbplayerCrxFileName = `asbplayer-extension-chrome-${asbplayerVersion}.crx`;
export const asbplayerCrxUrl =
    `https://github.com/asbplayer/asbplayer/releases/download/v${asbplayerVersion}/` + asbplayerCrxFileName;
export const asbplayerCrxSha256 = '8a092a236b3544934edfd9476059f6591259a26f3e020a4d95467aeee7954a02';
export const asbplayerPopupPath = process.env.ASBPLAYER_POPUP_PATH ?? 'popup-ui.html';
