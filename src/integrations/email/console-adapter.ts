import type { EmailProvider } from '@/integrations';
import { logger } from '@/lib/logger';
import { ResendEmailAdapter } from './resend-adapter';

export class ConsoleEmailAdapter implements EmailProvider {
  public readonly name = 'console';

  async sendTransactional(input: {
    to: string;
    subject: string;
    html: string;
  }): Promise<{ messageId: string }> {
    const messageId = `console_${Date.now()}`;
    logger.info('Transactional email dispatched (console adapter)', {
      messageId,
      to: input.to,
      subject: input.subject,
    });
    return { messageId };
  }
}

export function getEmailProvider(): EmailProvider {
  if (
    process.env.EMAIL_PROVIDER === 'resend' &&
    process.env.RESEND_API_KEY &&
    process.env.NODE_ENV !== 'test'
  ) {
    return new ResendEmailAdapter(process.env.RESEND_API_KEY);
  }
  return new ConsoleEmailAdapter();
}
