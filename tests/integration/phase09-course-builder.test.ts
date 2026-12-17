import { afterAll, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { resolveSessionByRawToken } from '@/lib/auth';
import { AppError } from '@/lib/errors';
import { registerUser } from '@/modules/identity/service';
import {
  acceptWorkspaceInvitation,
  createWorkspace,
  inviteWorkspaceMember,
} from '@/modules/workspace/service';
import {
  addCourseResource,
  archiveCourse,
  createCourse,
  createLesson,
  createSection,
  ensureDefaultCategories,
  getCourseForBuilder,
  moderateCourse,
  publishApprovedCourse,
  reorderLessons,
  submitCourseForReview,
  updateCourse,
} from '@/modules/catalog/service';

try {
  process.loadEnvFile?.('.env');
} catch {
  // .env optional
}

const runId = `p9-${Date.now()}`;
const createdUserIds: string[] = [];
const createdWorkspaceIds: string[] = [];
const createdCourseIds: string[] = [];

afterAll(async () => {
  if (createdCourseIds.length > 0) {
    await db.course.deleteMany({ where: { id: { in: createdCourseIds } } });
  }
  if (createdWorkspaceIds.length > 0) {
    await db.workspace.deleteMany({ where: { id: { in: createdWorkspaceIds } } });
  }
  if (createdUserIds.length > 0) {
    await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
  }
  await db.$disconnect();
});

describe('Phase 09 Integration — Course Builder, Curriculum Ordering, Ownership & Publication', () => {
  it('supports course creation, draft editing, sections, lessons, resources, lesson ordering, and publication lifecycle', async () => {
    const categories = await ensureDefaultCategories();
    const rootCat = categories.find((c) => c.parentId === null)!;
    const subCat = categories.find((c) => c.parentId === rootCat.id);

    const instReg = await registerUser({
      fullName: 'Tariq Instructor',
      email: `tariq-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    const modReg = await registerUser({
      fullName: 'Nadia Moderator',
      email: `mod-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    createdUserIds.push(instReg.user.id, modReg.user.id);

    await db.userPlatformRole.create({
      data: { userId: modReg.user.id, role: 'COURSE_MODERATOR' },
    });

    let instSession = await resolveSessionByRawToken(instReg.session.rawToken);
    const modSession = await resolveSessionByRawToken(modReg.session.rawToken);

    const ws = await createWorkspace(instSession, {
      type: 'INDIVIDUAL',
      name: 'Tariq Studio',
      slug: `tariq-studio-${runId}`,
    });
    createdWorkspaceIds.push(ws.id);
    instSession = await resolveSessionByRawToken(instReg.session.rawToken);

    // 1. Course creation (all fields)
    const course = await createCourse(instSession, {
      workspaceId: ws.id,
      title: 'English Speaking Masterclass',
      subtitle: 'Workplace & academic speaking fluency',
      description: 'Comprehensive speaking curriculum with structured drills and pronunciation modules.',
      categoryId: rootCat.id,
      subcategoryId: subCat?.id ?? null,
      level: 'Intermediate',
      language: 'en',
      thumbnailKey: 's3://qudraty/thumbs/eng.png',
      learningObjectives: ['Speak clearly under pressure', 'Master workplace intonation'],
      requirements: ['Basic English comprehension'],
      targetAudience: ['Working professionals', 'IELTS candidates'],
    });
    createdCourseIds.push(course.id);
    expect(course.status).toBe('DRAFT');
    expect(course.learningObjectives).toHaveLength(2);

    // 2. Course editing & draft persistence
    const edited = await updateCourse(instSession, {
      courseId: course.id,
      title: 'English Speaking Masterclass v2',
      subtitle: 'Updated short description',
    });
    expect(edited.title).toBe('English Speaking Masterclass v2');

    // Cannot submit empty draft without lessons (BR-08)
    await expect(submitCourseForReview(instSession, { courseId: course.id })).rejects.toThrow(
      /at least one section and one lesson/i
    );

    // Cannot bypass moderation directly to PUBLISHED
    await expect(publishApprovedCourse(instSession, { courseId: course.id })).rejects.toThrow(
      AppError
    );

    // 3. Curriculum: section, video & text lessons, preview, resource, and lesson ordering
    const sec = await createSection(instSession, {
      courseId: course.id,
      title: 'Section 1: Pronunciation',
    });
    const l1 = await createLesson(instSession, {
      sectionId: sec.id,
      title: 'Lesson A: Diagnostic',
      description: 'Initial speaking baseline',
      type: 'VIDEO',
      videoAssetId: 'vid_001',
      isFreePreview: true,
    });
    const l2 = await createLesson(instSession, {
      sectionId: sec.id,
      title: 'Lesson B: Intonation Guide',
      type: 'TEXT',
      contentMarkdown: '# Intonation\nPractice rising and falling tones.',
      isFreePreview: false,
    });
    const l3 = await createLesson(instSession, {
      sectionId: sec.id,
      title: 'Lesson C: Drill Audio',
      type: 'VIDEO',
      videoAssetId: 'vid_002',
    });

    await addCourseResource(instSession, {
      courseId: course.id,
      lessonId: l1.id,
      title: 'Speaking Rubric PDF',
      storageKey: 's3://qudraty/resources/rubric.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 4096,
    });

    // Reorder lessons: C, A, B
    const reordered = await reorderLessons(instSession, {
      sectionId: sec.id,
      orderedLessonIds: [l3.id, l1.id, l2.id],
    });
    expect(reordered.map((l) => l.id)).toEqual([l3.id, l1.id, l2.id]);

    // Verify persistence via getCourseForBuilder
    const loaded = await getCourseForBuilder(instSession, course.id);
    expect(loaded?.sections[0]?.lessons.map((l) => l.id)).toEqual([l3.id, l1.id, l2.id]);
    expect(loaded?.resources).toHaveLength(1);

    // 4. Publication transitions: DRAFT -> IN_REVIEW -> REJECTED -> IN_REVIEW -> APPROVED -> PUBLISHED -> ARCHIVED
    const submitted = await submitCourseForReview(instSession, { courseId: course.id });
    expect(submitted.status).toBe('IN_REVIEW');

    // Non-moderator cannot moderate
    await expect(
      moderateCourse(instSession, { courseId: course.id, decision: 'APPROVED' })
    ).rejects.toThrow(AppError);

    // Moderator rejects with feedback, instructor resubmits, moderator approves
    const rejected = await moderateCourse(modSession, {
      courseId: course.id,
      decision: 'REJECTED',
      feedback: 'Add clearer practice rubric.',
    });
    expect(rejected.status).toBe('REJECTED');
    expect(rejected.reviewFeedback).toBe('Add clearer practice rubric.');

    await submitCourseForReview(instSession, { courseId: course.id });
    const approved = await moderateCourse(modSession, {
      courseId: course.id,
      decision: 'APPROVED',
    });
    expect(approved.status).toBe('APPROVED');

    const published = await publishApprovedCourse(instSession, { courseId: course.id });
    expect(published.status).toBe('PUBLISHED');

    const archived = await archiveCourse(instSession, { courseId: course.id });
    expect(archived.status).toBe('ARCHIVED');
  });

  it('enforces academy ownership and membership permission boundaries on courses', async () => {
    const categories = await ensureDefaultCategories();
    const rootCat = categories.find((c) => c.parentId === null)!;

    const ownerReg = await registerUser({
      fullName: 'Academy Owner',
      email: `acad-owner-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    const instAReg = await registerUser({
      fullName: 'Academy Inst A',
      email: `acad-insta-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    const instBReg = await registerUser({
      fullName: 'Academy Inst B',
      email: `acad-instb-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    const staffNoCourseReg = await registerUser({
      fullName: 'Schedule Only Staff',
      email: `acad-staff-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    createdUserIds.push(
      ownerReg.user.id,
      instAReg.user.id,
      instBReg.user.id,
      staffNoCourseReg.user.id
    );

    let ownerSession = await resolveSessionByRawToken(ownerReg.session.rawToken);
    const academy = await createWorkspace(ownerSession, {
      type: 'ACADEMY',
      name: 'Qudraty Academy Test',
      slug: `qudraty-acad-${runId}`,
    });
    createdWorkspaceIds.push(academy.id);
    ownerSession = await resolveSessionByRawToken(ownerReg.session.rawToken);

    // Invite Inst A, Inst B, and Staff (schedules-only)
    const invA = await inviteWorkspaceMember(ownerSession, {
      workspaceId: academy.id,
      email: instAReg.user.email,
      role: 'ACADEMY_INSTRUCTOR',
    });
    const invB = await inviteWorkspaceMember(ownerSession, {
      workspaceId: academy.id,
      email: instBReg.user.email,
      role: 'ACADEMY_INSTRUCTOR',
    });
    const invStaff = await inviteWorkspaceMember(ownerSession, {
      workspaceId: academy.id,
      email: staffNoCourseReg.user.email,
      role: 'ACADEMY_STAFF',
      permissions: ['MANAGE_SCHEDULES'],
    });

    await acceptWorkspaceInvitation(await resolveSessionByRawToken(instAReg.session.rawToken), {
      token: invA.invitationToken,
    });
    await acceptWorkspaceInvitation(await resolveSessionByRawToken(instBReg.session.rawToken), {
      token: invB.invitationToken,
    });
    await acceptWorkspaceInvitation(
      await resolveSessionByRawToken(staffNoCourseReg.session.rawToken),
      { token: invStaff.invitationToken }
    );

    const instASession = await resolveSessionByRawToken(instAReg.session.rawToken);
    const instBSession = await resolveSessionByRawToken(instBReg.session.rawToken);
    const staffSession = await resolveSessionByRawToken(staffNoCourseReg.session.rawToken);

    // Staff without MANAGE_COURSES cannot create a course
    await expect(
      createCourse(staffSession, {
        workspaceId: academy.id,
        title: 'Unauthorized Staff Course',
        description: 'Should be blocked because staff lacks MANAGE_COURSES.',
        categoryId: rootCat.id,
      })
    ).rejects.toThrow(AppError);

    // Inst A creates an academy course
    const courseA = await createCourse(instASession, {
      workspaceId: academy.id,
      title: 'Academy TypeScript Track',
      description: 'Authored by Academy Instructor A inside the shared Academy workspace.',
      categoryId: rootCat.id,
    });
    createdCourseIds.push(courseA.id);

    // Inst B (different instructor in same academy) CANNOT edit Inst A's course
    await expect(
      updateCourse(instBSession, { courseId: courseA.id, title: 'Hijacked Title' })
    ).rejects.toThrow(/only manage courses they authored/i);

    // Academy Owner CAN edit Inst A's academy course
    const ownerEdited = await updateCourse(ownerSession, {
      courseId: courseA.id,
      title: 'Academy TypeScript Track (Official)',
    });
    expect(ownerEdited.title).toBe('Academy TypeScript Track (Official)');
  });
});
