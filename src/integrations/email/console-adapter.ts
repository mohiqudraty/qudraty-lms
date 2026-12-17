import type { EmailProvider } from '@/integrations';
import { logger } from '@/lib/logger';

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
  return new ConsoleEmailAdapter();
}
