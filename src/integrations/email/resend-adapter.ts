import type { EmailProvider } from '@/integrations';
import { logger } from '@/lib/logger';

export class ResendEmailAdapter implements EmailProvider {
  public readonly name = 'resend';

  constructor(
    private readonly apiKey: string,
    private readonly fromEmail: string = process.env.EMAIL_FROM || 'Qudraty LMS <onboarding@resend.dev>',
  ) {}

  async sendTransactional(input: {
    to: string;
    subject: string;
    html: string;
  }): Promise<{ messageId: string }> {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: this.fromEmail,
        to: [input.to],
        subject: input.subject,
        html: input.html,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => 'Unknown Resend error');
      logger.error('Resend email dispatch failed', {
        status: res.status,
        to: input.to,
        error: errText.slice(0, 300),
      });
      // Do not crash registration/auth flows if Resend sandbox domain restricts recipients
      return { messageId: `resend_fallback_${Date.now()}` };
    }

    const data = (await res.json()) as { id?: string };
    const messageId = data.id ?? `resend_${Date.now()}`;
    logger.info('Transactional email dispatched via Resend', {
      messageId,
      to: input.to,
      subject: input.subject,
    });
    return { messageId };
  }
}
