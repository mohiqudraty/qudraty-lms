import { afterAll, describe, expect, it } from 'vitest';
import type { EmailProvider } from '@/integrations';
import type { AuthenticatedSession } from '@/lib/auth';
import { db } from '@/lib/db';
import {
  createNotification,
  getDirectMessageThread,
  listDiscussionMessages,
  listUserNotifications,
  markNotificationRead,
  moderateDiscussionMessage,
  postDiscussionMessage,
  processPendingJobs,
  replyToDirectMessageThread,
  reportDiscussionMessage,
  startDirectMessageThread,
} from '@/modules/communication/service';

function makeActor(
  userId: string,
  email: string,
  fullName: string,
  platformRoles: AuthenticatedSession['platformRoles'] = ['STUDENT'],
): AuthenticatedSession {
  return {
    sessionId: `sess_${userId}`,
    userId,
    email,
    fullName,
    avatarUrl: null,
    timezone: 'UTC',
    status: 'ACTIVE',
    emailVerified: new Date(),
    activeWorkspaceId: null,
    platformRoles,
    memberships: [],
    expiresAt: new Date(Date.now() + 3600_000),
  };
}

describe('Phase 16: Communication, Notifications, Messaging & Discussions (Neon DB)', () => {
  const tag = `p16-${Date.now()}`;
  const createdUserIds: string[] = [];
  const createdWorkspaceIds: string[] = [];
  const createdCategoryIds: string[] = [];
  const createdJobKeys: string[] = [];

  afterAll(async () => {
    if (createdJobKeys.length > 0) {
      await db.backgroundJob.deleteMany({
        where: { idempotencyKey: { in: createdJobKeys } },
      });
    }
    // Also clean any jobs created during this test run matching the tag
    await db.backgroundJob.deleteMany({
      where: { idempotencyKey: { contains: tag } },
    });
    if (createdWorkspaceIds.length > 0) {
      await db.enrollment.deleteMany({
        where: { offering: { workspaceId: { in: createdWorkspaceIds } } },
      });
      await db.courseOffering.deleteMany({
        where: { workspaceId: { in: createdWorkspaceIds } },
      });
      await db.course.deleteMany({
        where: { workspaceId: { in: createdWorkspaceIds } },
      });
      await db.workspace.deleteMany({ where: { id: { in: createdWorkspaceIds } } });
    }
    if (createdCategoryIds.length > 0) {
      await db.category.deleteMany({ where: { id: { in: createdCategoryIds } } });
    }
    if (createdUserIds.length > 0) {
      await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
  });

  it('verifies notifications, deduplication, email job processing, scoped messaging, and course/lesson discussions', async () => {
    const [instructor, student, outsider, supportAgent] = await Promise.all([
      db.user.create({
        data: {
          email: `inst-${tag}@qudraty.test`,
          fullName: 'Instructor Tariq',
          emailVerified: new Date(),
        },
      }),
      db.user.create({
        data: {
          email: `stu-${tag}@qudraty.test`,
          fullName: 'Student Nadia',
          emailVerified: new Date(),
        },
      }),
      db.user.create({
        data: {
          email: `out-${tag}@qudraty.test`,
          fullName: 'Outsider Omar',
          emailVerified: new Date(),
        },
      }),
      db.user.create({
        data: {
          email: `sup-${tag}@qudraty.test`,
          fullName: 'Support Sara',
          emailVerified: new Date(),
          platformRoles: { create: { role: 'SUPPORT_AGENT' } },
        },
      }),
    ]);
    createdUserIds.push(instructor.id, student.id, outsider.id, supportAgent.id);

    const instActor = makeActor(instructor.id, instructor.email, instructor.fullName);
    const stuActor = makeActor(student.id, student.email, student.fullName);
    const outActor = makeActor(outsider.id, outsider.email, outsider.fullName);
    const supActor = makeActor(supportAgent.id, supportAgent.email, supportAgent.fullName, [
      'SUPPORT_AGENT',
    ]);

    const workspace = await db.workspace.create({
      data: {
        type: 'INDIVIDUAL',
        name: `Comm Academy ${tag}`,
        slug: `comm-${tag}`,
        ownerId: instructor.id,
        memberships: {
          create: { userId: instructor.id, role: 'ACADEMY_OWNER', status: 'ACTIVE' },
        },
      },
    });
    createdWorkspaceIds.push(workspace.id);

    const category = await db.category.create({
      data: {
        name: `Comm Cat ${tag}`,
        slug: `comm-cat-${tag}`,
      },
    });
    createdCategoryIds.push(category.id);

    const course = await db.course.create({
      data: {
        workspaceId: workspace.id,
        categoryId: category.id,
        createdById: instructor.id,
        title: `Communication Test Course ${tag}`,
        slug: `comm-course-${tag}`,
        description: 'Integration test course for communication.',
        level: 'BEGINNER',
        status: 'PUBLISHED',
        sections: {
          create: {
            title: 'Week 1',
            position: 1,
            lessons: {
              create: {
                title: 'Welcome Lesson',
                type: 'TEXT',
                position: 1,
              },
            },
          },
        },
      },
      include: { sections: { include: { lessons: true } } },
    });
    const lesson = course.sections[0]!.lessons[0]!;

    const offering = await db.courseOffering.create({
      data: {
        workspaceId: workspace.id,
        courseId: course.id,
        instructorId: instructor.id,
        label: 'Cohort A',
        deliveryMode: 'COHORT',
        priceMinor: 0,
        currency: 'USD',
        maxCapacity: 20,
        status: 'OPEN_FOR_ENROLLMENT',
      },
    });

    await db.enrollment.create({
      data: {
        studentId: student.id,
        offeringId: offering.id,
        status: 'ACTIVE',
        courseTitleSnapshot: course.title,
        offeringLabelSnapshot: offering.label,
      },
    });

    // 1. Notification creation + duplicate prevention + read status + authorization
    const eventKey = `enrollment_confirmed:${tag}`;
    const first = await createNotification({
      userId: student.id,
      type: 'ENROLLMENT_CONFIRMED',
      channel: 'IN_APP',
      eventKey,
      title: 'Welcome to Cohort A',
      body: 'Your seat is confirmed.',
      actionUrl: '/student',
      sendEmail: true,
    });
    expect(first.deduplicated).toBe(false);
    expect(first.emailJobEnqueued).toBe(true);
    createdJobKeys.push(`email:${student.id}:${eventKey}`);

    // Duplicate event for same user must NOT create a second notification or email job
    const duplicate = await createNotification({
      userId: student.id,
      type: 'ENROLLMENT_CONFIRMED',
      channel: 'IN_APP',
      eventKey,
      title: 'Welcome to Cohort A',
      body: 'Duplicate attempt.',
      sendEmail: true,
    });
    expect(duplicate.deduplicated).toBe(true);
    expect(duplicate.notification.id).toBe(first.notification.id);
    expect(duplicate.emailJobEnqueued).toBe(false);

    // Outsider cannot mark student's notification read
    await expect(markNotificationRead(outActor, first.notification.id)).rejects.toThrow(
      /own notifications/i,
    );

    const beforeRead = await listUserNotifications(stuActor, { unreadOnly: true });
    expect(beforeRead.unreadCount).toBe(1);

    const marked = await markNotificationRead(stuActor, first.notification.id);
    expect(marked.readAt).toBeTruthy();

    const afterRead = await listUserNotifications(stuActor, { unreadOnly: true });
    expect(afterRead.unreadCount).toBe(0);

    // 2. Background Email Job Processing
    const sentEmails: Array<{ to: string; subject: string; html: string }> = [];
    const spyEmailProvider: EmailProvider = {
      name: 'test-spy',
      async sendTransactional(input) {
        sentEmails.push(input);
        return { messageId: `spy_${sentEmails.length}` };
      },
    };

    const jobRun = await processPendingJobs({ limit: 50, emailProvider: spyEmailProvider });
    expect(jobRun.processed).toBeGreaterThanOrEqual(1);
    const matchingEmails = sentEmails.filter(
      (e) => e.to === student.email && e.subject.includes('Welcome to Cohort A'),
    );
    expect(matchingEmails).toHaveLength(1);

    // 3. Direct Messaging Authorization & Visibility
    // Unenrolled outsider CANNOT message instructor on offering
    await expect(
      startDirectMessageThread(outActor, {
        recipientId: instructor.id,
        contextType: 'OFFERING',
        offeringId: offering.id,
        subject: 'Unauthorized question',
        body: 'Can I message you?',
      }),
    ).rejects.toThrow(/enrolled student/i);

    // Two non-support users CANNOT open a SUPPORT thread
    await expect(
      startDirectMessageThread(outActor, {
        recipientId: student.id,
        contextType: 'SUPPORT',
        subject: 'Fake support',
        body: 'Hello',
      }),
    ).rejects.toThrow(/authorized support staff/i);

    // Enrolled student CAN message offering instructor
    const thread = await startDirectMessageThread(stuActor, {
      recipientId: instructor.id,
      contextType: 'OFFERING',
      offeringId: offering.id,
      subject: 'Question about Week 1',
      body: 'Hi Instructor, where is the workbook?',
    });
    expect(thread.messages).toHaveLength(1);

    // Instructor replies
    await replyToDirectMessageThread(instActor, {
      threadId: thread.id,
      body: 'It is attached to Lesson 1!',
    });

    // Outsider CANNOT view or reply to private thread
    await expect(getDirectMessageThread(outActor, thread.id)).rejects.toThrow(/not authorized/i);
    await expect(
      replyToDirectMessageThread(outActor, { threadId: thread.id, body: 'Snooping' }),
    ).rejects.toThrow(/do not have access/i);

    // Authorized Support Agent CAN message user
    const supportThread = await startDirectMessageThread(supActor, {
      recipientId: outsider.id,
      contextType: 'SUPPORT',
      subject: 'Account help',
      body: 'How can we help you today?',
    });
    expect(supportThread.contextType).toBe('SUPPORT');

    // 4. Course & Lesson Discussions + Announcements + Moderation
    // Student CANNOT post an ANNOUNCEMENT
    await expect(
      postDiscussionMessage(stuActor, {
        offeringId: offering.id,
        kind: 'ANNOUNCEMENT',
        body: 'Unauthorized announcement',
      }),
    ).rejects.toThrow(/announcements/i);

    // Unenrolled outsider CANNOT post or view discussions
    await expect(
      postDiscussionMessage(outActor, {
        offeringId: offering.id,
        kind: 'DISCUSSION',
        body: 'Unenrolled post',
      }),
    ).rejects.toThrow(/enrolled/i);
    await expect(listDiscussionMessages(outActor, { offeringId: offering.id })).rejects.toThrow(
      /enrolled/i,
    );

    // Instructor posts ANNOUNCEMENT -> enqueues bulk notification job
    const announcement = await postDiscussionMessage(instActor, {
      offeringId: offering.id,
      kind: 'ANNOUNCEMENT',
      body: `Live Q&A starts Friday ${tag}`,
    });
    createdJobKeys.push(`bulk:${offering.id}:announcement:${announcement.id}`);

    // Enrolled student posts lesson-scoped discussion and reply
    const disc = await postDiscussionMessage(stuActor, {
      offeringId: offering.id,
      lessonId: lesson.id,
      kind: 'DISCUSSION',
      body: 'Great intro lesson!',
    });
    const reply = await postDiscussionMessage(instActor, {
      offeringId: offering.id,
      lessonId: lesson.id,
      kind: 'REPLY',
      parentId: disc.id,
      body: 'Glad you liked it!',
    });
    expect(reply.parentId).toBe(disc.id);

    // Report & moderate discussion message
    const reported = await reportDiscussionMessage(stuActor, {
      messageId: disc.id,
      reason: 'Accidental duplicate post',
    });
    expect(reported.reportedCount).toBe(1);

    // Student cannot moderate
    await expect(
      moderateDiscussionMessage(stuActor, { messageId: disc.id, hide: true }),
    ).rejects.toThrow(/moderate/i);

    // Instructor hides message + audit log created
    const moderated = await moderateDiscussionMessage(instActor, {
      messageId: disc.id,
      hide: true,
      note: 'Hidden per student request',
    });
    expect(moderated.isHidden).toBe(true);

    const visibleToStudent = await listDiscussionMessages(stuActor, {
      offeringId: offering.id,
      lessonId: lesson.id,
    });
    expect(visibleToStudent.some((m) => m.id === disc.id)).toBe(false);

    const visibleToInstructor = await listDiscussionMessages(instActor, {
      offeringId: offering.id,
      lessonId: lesson.id,
      includeHidden: true,
    });
    expect(visibleToInstructor.some((m) => m.id === disc.id)).toBe(true);
  });
});
