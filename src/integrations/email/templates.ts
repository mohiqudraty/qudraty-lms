export const NOTIFICATION_TYPES = [
  'ENROLLMENT_CONFIRMED',
  'PAYMENT_CONFIRMED',
  'CLASS_REMINDER',
  'CLASS_CANCELLED',
  'CLASS_RESCHEDULED',
  'ASSIGNMENT_DEADLINE',
  'ASSIGNMENT_GRADED',
  'COURSE_ANNOUNCEMENT',
  'CERTIFICATE_AVAILABLE',
  'ACADEMY_INVITATION',
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_CHANNELS = ['IN_APP', 'EMAIL', 'REALTIME', 'PUSH'] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export interface NotificationEmailData {
  recipientName: string;
  title: string;
  body: string;
  actionUrl?: string | null;
  actionLabel?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const SUBJECT_PREFIX: Record<NotificationType, string> = {
  ENROLLMENT_CONFIRMED: 'Enrollment Confirmed',
  PAYMENT_CONFIRMED: 'Payment Receipt',
  CLASS_REMINDER: 'Upcoming Class Reminder',
  CLASS_CANCELLED: 'Class Cancelled',
  CLASS_RESCHEDULED: 'Class Rescheduled',
  ASSIGNMENT_DEADLINE: 'Assignment Deadline Reminder',
  ASSIGNMENT_GRADED: 'Assignment Graded',
  COURSE_ANNOUNCEMENT: 'Course Announcement',
  CERTIFICATE_AVAILABLE: 'Your Certificate is Ready',
  ACADEMY_INVITATION: 'Academy Invitation',
};

const DEFAULT_CTA: Record<NotificationType, string> = {
  ENROLLMENT_CONFIRMED: 'Start Learning',
  PAYMENT_CONFIRMED: 'View Enrollment',
  CLASS_REMINDER: 'View Class Details',
  CLASS_CANCELLED: 'View Schedule',
  CLASS_RESCHEDULED: 'View Updated Schedule',
  ASSIGNMENT_DEADLINE: 'Open Assignment',
  ASSIGNMENT_GRADED: 'View Grade & Feedback',
  COURSE_ANNOUNCEMENT: 'View Announcement',
  CERTIFICATE_AVAILABLE: 'View & Download Certificate',
  ACADEMY_INVITATION: 'Accept Invitation',
};

export function renderNotificationEmail(
  type: NotificationType,
  data: NotificationEmailData,
): { subject: string; html: string } {
  const prefix = SUBJECT_PREFIX[type];
  const subject = `[Qudraty LMS] ${prefix}: ${data.title}`;
  const safeName = escapeHtml(data.recipientName);
  const safeTitle = escapeHtml(data.title);
  const safeBody = escapeHtml(data.body).replace(/\n/g, '<br/>');
  const ctaLabel = escapeHtml(data.actionLabel ?? DEFAULT_CTA[type]);
  const safeUrl = data.actionUrl ? escapeHtml(data.actionUrl) : null;

  const ctaBlock = safeUrl
    ? `<p style="margin:24px 0;"><a href="${safeUrl}" style="display:inline-block;background:#4f46e5;color:#ffffff;padding:10px 20px;border-radius:8px;text-decoration:none;font-weight:600;">${ctaLabel}</a></p>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<body style="font-family:Inter,Arial,sans-serif;background:#f8fafc;color:#0f172a;padding:24px;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:28px;">
    <p style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#4f46e5;font-weight:700;margin:0 0 8px;">Qudraty LMS</p>
    <h1 style="font-size:20px;margin:0 0 12px;color:#0f172a;">${safeTitle}</h1>
    <p style="font-size:14px;color:#334155;margin:0 0 12px;">Hello ${safeName},</p>
    <p style="font-size:14px;line-height:1.6;color:#334155;margin:0;">${safeBody}</p>
    ${ctaBlock}
    <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0 12px;" />
    <p style="font-size:12px;color:#64748b;margin:0;">You received this notification from Qudraty LMS.</p>
  </div>
</body>
</html>`;

  return { subject, html };
}
