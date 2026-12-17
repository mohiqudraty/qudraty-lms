import type { LiveMeetingProvider } from '@/integrations';
import { logger } from '@/lib/logger';

/**
 * External Meeting Link Adapter (non-native video conferencing).
 * Manages validated HTTPS meeting links (Zoom, Google Meet, Jitsi, LiveKit).
 * Native WebRTC video conferencing is NOT claimed or implemented here;
 * swap in a Zoom/LiveKit API adapter when live provider credentials are configured.
 */
export class ExternalLinkMeetingAdapter implements LiveMeetingProvider {
  public readonly name = 'external-link';

  async createMeeting(input: {
    title: string;
    startsAtIso: string;
    durationMinutes: number;
  }): Promise<{ joinUrl: string; externalId: string }> {
    const externalId = `ext_mtg_${Date.now().toString(36)}`;
    const base = process.env.LIVE_MEETING_BASE_URL || 'https://meet.qudraty.example';
    const joinUrl = `${base}/room/${externalId}`;
    logger.info('External meeting room reference created', {
      externalId,
      title: input.title,
      startsAtIso: input.startsAtIso,
      durationMinutes: input.durationMinutes,
    });
    return { joinUrl, externalId };
  }
}

export function isValidSecureMeetingUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getLiveMeetingProvider(): LiveMeetingProvider {
  return new ExternalLinkMeetingAdapter();
}
