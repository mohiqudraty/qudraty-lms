import { describe, expect, it } from 'vitest';
import {
  NOTIFICATION_TYPES,
  renderNotificationEmail,
} from '@/integrations/email/templates';

describe('Phase 16: Notification Email Templates', () => {
  it('renders subject and HTML for all 10 notification event types', () => {
    for (const type of NOTIFICATION_TYPES) {
      const rendered = renderNotificationEmail(type, {
        recipientName: 'Amina',
        title: `Test ${type}`,
        body: 'Important update from your course.',
        actionUrl: 'https://qudraty.example/student',
      });
      expect(rendered.subject).toContain('[Qudraty LMS]');
      expect(rendered.subject).toContain(`Test ${type}`);
      expect(rendered.html).toContain('Hello Amina');
      expect(rendered.html).toContain('https://qudraty.example/student');
    }
  });

  it('escapes HTML tags in recipient name, title, and body to prevent injection', () => {
    const rendered = renderNotificationEmail('COURSE_ANNOUNCEMENT', {
      recipientName: '<script>alert(1)</script>',
      title: '<b>Bold</b>',
      body: 'Line 1\n<img src=x onerror=alert(2)>',
    });
    expect(rendered.html).not.toContain('<script>');
    expect(rendered.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(rendered.html).toContain('&lt;img src=x onerror=alert(2)&gt;');
    expect(rendered.html).toContain('Line 1<br/>');
  });
});
