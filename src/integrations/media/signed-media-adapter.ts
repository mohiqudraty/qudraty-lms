import { createHmac, timingSafeEqual } from 'crypto';
import type { StorageProvider, VideoProvider } from '@/integrations';

const DEFAULT_MEDIA_SECRET = 'qudraty-dev-media-signing-secret-change-in-prod';

function getMediaSecret(): string {
  return process.env.MEDIA_SIGNING_SECRET || DEFAULT_MEDIA_SECRET;
}

export function signMediaToken(resourceKey: string, expiresAtEpochSec: number): string {
  return createHmac('sha256', getMediaSecret())
    .update(`${resourceKey}:${expiresAtEpochSec}`, 'utf8')
    .digest('hex');
}

export function verifyMediaToken(
  resourceKey: string,
  expiresAtEpochSec: number,
  signature: string
): boolean {
  if (Date.now() / 1000 > expiresAtEpochSec) return false;
  const expected = signMediaToken(resourceKey, expiresAtEpochSec);
  const a = Buffer.from(signature, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Signed-URL Video Provider Adapter.
 * Generates short-lived HMAC-signed playback URLs referencing external video hosting
 * (Mux / Cloudflare Stream / S3 HLS). Large video files are never stored on the app server.
 */
export class SignedVideoAdapter implements VideoProvider {
  public readonly name = 'signed-cdn';

  async createUploadUrl(input: {
    workspaceId: string;
    fileName: string;
  }): Promise<{ uploadUrl: string; assetId: string }> {
    const assetId = `vid_${input.workspaceId.slice(0, 8)}_${Date.now().toString(36)}`;
    const base = process.env.VIDEO_CDN_BASE_URL || 'https://media.qudraty.example';
    return {
      assetId,
      uploadUrl: `${base}/uploads/${assetId}?file=${encodeURIComponent(input.fileName)}`,
    };
  }

  async getSignedPlaybackUrl(input: {
    assetId: string;
    ttlSeconds: number;
  }): Promise<{ playbackUrl: string; expiresAt: string }> {
    const expiresEpoch = Math.floor(Date.now() / 1000) + input.ttlSeconds;
    const sig = signMediaToken(input.assetId, expiresEpoch);
    const base = process.env.VIDEO_CDN_BASE_URL || 'https://media.qudraty.example';
    return {
      playbackUrl: `${base}/streams/${encodeURIComponent(input.assetId)}/index.m3u8?exp=${expiresEpoch}&sig=${sig}`,
      expiresAt: new Date(expiresEpoch * 1000).toISOString(),
    };
  }
}

export class SignedStorageAdapter implements StorageProvider {
  public readonly name = 'signed-s3';

  async getPresignedUploadUrl(input: {
    key: string;
    contentType: string;
    maxBytes: number;
  }): Promise<{ uploadUrl: string }> {
    const expiresEpoch = Math.floor(Date.now() / 1000) + 600;
    const sig = signMediaToken(input.key, expiresEpoch);
    const base = process.env.STORAGE_CDN_BASE_URL || 'https://storage.qudraty.example';
    return {
      uploadUrl: `${base}/put/${encodeURIComponent(input.key)}?exp=${expiresEpoch}&sig=${sig}&max=${input.maxBytes}`,
    };
  }

  async getSignedDownloadUrl(input: {
    key: string;
    ttlSeconds: number;
  }): Promise<{ downloadUrl: string; expiresAt: string }> {
    const expiresEpoch = Math.floor(Date.now() / 1000) + input.ttlSeconds;
    const sig = signMediaToken(input.key, expiresEpoch);
    const base = process.env.STORAGE_CDN_BASE_URL || 'https://storage.qudraty.example';
    return {
      downloadUrl: `${base}/get/${encodeURIComponent(input.key)}?exp=${expiresEpoch}&sig=${sig}`,
      expiresAt: new Date(expiresEpoch * 1000).toISOString(),
    };
  }
}

export function getVideoProvider(): VideoProvider {
  return new SignedVideoAdapter();
}

export function getStorageProvider(): StorageProvider {
  return new SignedStorageAdapter();
}
