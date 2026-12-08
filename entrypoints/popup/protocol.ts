// SPDX-License-Identifier: Unlicense

// Protocol types for asbplayer's external extension API, kept as a local copy so that an
// external extension only needs this file and never asbplayer's packages.
//
// Frames travel over a browser.runtime.connect port named {@link portName} and use JSON-RPC 2.0.
// One JSON-RPC message per port message. Batches are not supported.
//
//   external extension -> asbplayer:
//     { jsonrpc: '2.0', id, method: 'initialize', params: { name?, version? } }
//     { jsonrpc: '2.0', id, method: 'approval-state', params: {} }
//     { jsonrpc: '2.0', id, method: <command>, params: object }
//   asbplayer -> external extension:
//     { jsonrpc: '2.0', id, result: object } or { jsonrpc: '2.0', id, error: object }
//
// `initialize` and `approval-state` are extension-only methods used for approval. Commands are the
// same methods the WebSocket server integration accepts. A frame sent without an `id` is a
// notification and is never answered.
//
// Mirrors asbplayer 1.24. Methods added in later releases, such as `get-playback-state`, are
// intentionally absent.

export const portName = 'asbplayer-external-v1';

export interface JsonRpcError {
    readonly code: number;
    readonly message: string;
    readonly data?: unknown;
}

export interface JsonRpcRequest<TParams = unknown> {
    readonly jsonrpc: '2.0';
    readonly id: string;
    readonly method: string;
    readonly params?: TParams;
}

export interface JsonRpcNotification<TParams = unknown> {
    readonly jsonrpc: '2.0';
    readonly method: string;
    readonly params?: TParams;
}

export interface JsonRpcSuccessResponse<TResult> {
    readonly jsonrpc: '2.0';
    readonly id: string;
    readonly result: TResult;
}

export interface JsonRpcErrorResponse {
    readonly jsonrpc: '2.0';
    readonly id: string;
    readonly error: JsonRpcError;
}

export type JsonRpcResponse<TResult> = JsonRpcSuccessResponse<TResult> | JsonRpcErrorResponse;

export type ApprovalState = 'approved' | 'pending' | 'denied';

// `initialize` returns immediately with the current state. If pending, poll `approval-state`.
// After `denied`, asbplayer closes the connection.
export interface InitializeParams {
    /** Self-reported, untrusted display name shown next to the extension ID in asbplayer's approval UI. */
    readonly name?: string;
    readonly version?: string;
}

export interface InitializeResult {
    readonly state: ApprovalState;
}

export interface ApprovalStateResult {
    readonly state: ApprovalState;
}

export type CaptureKind = 'audio' | 'image';

export interface MineSubtitleParams {
    readonly fields: { [key: string]: string };
    readonly postMineAction: number;
    readonly mediaId?: string;
    readonly noteId?: number;
    /** UUID for the card saved into asbplayer's mining history. An existing card with the same ID is replaced. */
    readonly asbplayerCardId?: string;
    /** Capture these even when the recording settings are off. A failed capture still saves the card. */
    readonly forceCapture?: readonly CaptureKind[];
}

export interface MineSubtitleResult {
    /** Whether the mining flow was accepted (dispatched), not whether a card was completed. */
    readonly published: boolean;
}

export interface GetMiningHistoryParams {
    readonly filter?: {
        /** Omit to match any card ID. */
        readonly cardIds?: readonly string[];
    };
    readonly limit: number;
}

export interface MiningHistoryAudio {
    readonly base64: string;
    readonly extension: 'ogg' | 'webm' | 'mp3';
    readonly paddingStart: number;
    readonly paddingEnd: number;
    readonly start?: number;
    readonly end?: number;
    readonly playbackRate?: number;
    /** 1 = DRM protected, 2 = file link lost, 3 = capture failed. */
    readonly error?: 1 | 2 | 3;
}

export interface MiningHistoryImage {
    readonly base64: string;
    readonly extension: 'jpeg' | 'webm' | 'webp';
    readonly animated?: boolean;
    /** 1 = capture failed, 2 = file link lost. */
    readonly error?: 1 | 2;
}

export interface MiningHistoryCard {
    readonly id: string;
    readonly subtitle: SubtitleCue;
    readonly url?: string;
    readonly audio?: MiningHistoryAudio;
    readonly image?: MiningHistoryImage;
}

export interface GetMiningHistoryResult {
    readonly cards: MiningHistoryCard[];
}

export interface LoadSubtitlesParams {
    readonly files?: { base64: string; name: string }[];
    readonly mediaId?: string;
}

export interface SeekTimestampParams {
    readonly timestamp: number;
    readonly mediaId?: string;
}

export interface GetBoundMediaParams {}

export interface BoundMedia {
    readonly id: string; // Derived from a hash of `streaming:<tabId>:<src>` or `local:<asbplayerId>`.
    readonly type: 'streaming' | 'local';
    readonly title?: string;
    readonly faviconUrl?: string;
    readonly loadedSubtitles: { trackNumber: number; fileName: string }[];
    readonly active: boolean;
}

export interface GetBoundMediaResult {
    readonly media: BoundMedia[];
}

export interface GetSubtitlesParams {
    readonly mediaId?: string;
    readonly trackNumbers?: number[];
}

export interface SubtitleCue {
    readonly text: string;
    readonly start: number;
    readonly end: number;
    readonly track: number;
}

export interface GetSubtitlesResult {
    readonly subtitles: SubtitleCue[];
}

export interface ClientInfoResult {
    readonly protocols: readonly 'jsonrpc-2.0'[];
}

/** The OpenRPC document for the running asbplayer build. Its full shape is defined by external-api/openrpc.json. */
export type RpcDiscoverResult = Record<string, unknown>;

export interface MethodParams {
    readonly initialize: InitializeParams;
    readonly 'approval-state': Record<string, never>;
    readonly 'mine-subtitle': MineSubtitleParams;
    readonly 'load-subtitles': LoadSubtitlesParams;
    readonly 'seek-timestamp': SeekTimestampParams;
    readonly 'get-bound-media': GetBoundMediaParams;
    readonly 'get-subtitles': GetSubtitlesParams;
    readonly 'get-mining-history': GetMiningHistoryParams;
    readonly 'client-info': Record<string, never>;
    readonly 'rpc.discover': Record<string, never>;
}

export interface MethodResults {
    readonly initialize: InitializeResult;
    readonly 'approval-state': ApprovalStateResult;
    readonly 'mine-subtitle': MineSubtitleResult;
    readonly 'load-subtitles': Record<string, never>;
    readonly 'seek-timestamp': Record<string, never>;
    readonly 'get-bound-media': GetBoundMediaResult;
    readonly 'get-subtitles': GetSubtitlesResult;
    readonly 'get-mining-history': GetMiningHistoryResult;
    readonly 'client-info': ClientInfoResult;
    readonly 'rpc.discover': RpcDiscoverResult;
}

export type ExternalMethod = keyof MethodParams;

// Post-mine actions, same values as asbplayer's PostMineAction enum.
export const PostMineAction = {
    none: 0,
    showAnkiDialog: 1,
    updateLastCard: 2,
    exportCard: 3,
    showUpdateCardDialog: 4,
} as const;
