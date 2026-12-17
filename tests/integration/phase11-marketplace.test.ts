import { afterAll, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { resolveSessionByRawToken } from '@/lib/auth';
import { AppError } from '@/lib/errors';
import { registerUser } from '@/modules/identity/service';
import { createWorkspace } from '@/modules/workspace/service';
import {
  createCourse,
  createLesson,
  createSection,
  ensureDefaultCategories,
  moderateCourse,
  publishApprovedCourse,
  submitCourseForReview,
} from '@/modules/catalog/service';
import {
  getPublicAcademyProfile,
  getPublicCourseDetailsBySlug,
  getPublicInstructorProfile,
  searchMarketplaceCourses,
  upsertCourseReview,
} from '@/modules/catalog/marketplace-service';
import {
  createOffering,
  reserveOfferingSeat,
  updateOfferingStatus,
} from '@/modules/scheduling/service';

try {
  process.loadEnvFile?.('.env');
} catch {
  // .env optional
}

const runId = `p11-${Date.now()}`;
const createdUserIds: string[] = [];
const createdWorkspaceIds: string[] = [];
const createdCourseIds: string[] = [];

afterAll(async () => {
  if (createdCourseIds.length > 0) {
    const offerings = await db.courseOffering.findMany({
      where: { courseId: { in: createdCourseIds } },
      select: { id: true },
    });
    const offIds = offerings.map((o) => o.id);
    if (offIds.length > 0) {
      await db.enrollment.deleteMany({ where: { offeringId: { in: offIds } } });
      await db.courseOffering.deleteMany({ where: { id: { in: offIds } } });
    }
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

describe('Phase 11 Integration — Public Marketplace, Search, Filters, Pagination & Private Data Boundaries', () => {
  it('enforces course visibility, private lesson stripping, multi-filters, pagination, profiles, and verified reviews', async () => {
    const categories = await ensureDefaultCategories();
    const langCat = categories.find((c) => c.slug === 'language-communication')!;
    const engCat = categories.find((c) => c.slug === 'software-engineering')!;

    const ownerReg = await registerUser({
      fullName: 'Marketplace Instructor',
      email: `mkt-inst-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    const modReg = await registerUser({
      fullName: 'Marketplace Moderator',
      email: `mkt-mod-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    const studentReg = await registerUser({
      fullName: 'Enrolled Reviewer',
      email: `mkt-st-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    const outsiderReg = await registerUser({
      fullName: 'Unenrolled Visitor',
      email: `mkt-out-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    createdUserIds.push(ownerReg.user.id, modReg.user.id, studentReg.user.id, outsiderReg.user.id);

    await db.userPlatformRole.create({
      data: { userId: modReg.user.id, role: 'COURSE_MODERATOR' },
    });
    await db.instructorProfile.create({
      data: {
        userId: ownerReg.user.id,
        handle: `tariq-${runId}`,
        headline: 'Lead Speaking & Engineering Coach',
        bio: 'Verified instructor bio.',
        isVerified: true,
      },
    });

    let ownerSession = await resolveSessionByRawToken(ownerReg.session.rawToken);
    const modSession = await resolveSessionByRawToken(modReg.session.rawToken);
    const studentSession = await resolveSessionByRawToken(studentReg.session.rawToken);
    const outsiderSession = await resolveSessionByRawToken(outsiderReg.session.rawToken);

    const academy = await createWorkspace(ownerSession, {
      type: 'ACADEMY',
      name: `Qudraty Showcase Academy ${runId}`,
      slug: `showcase-acad-${runId}`,
    });
    createdWorkspaceIds.push(academy.id);
    ownerSession = await resolveSessionByRawToken(ownerReg.session.rawToken);

    // 1. Create a DRAFT course (MUST remain invisible publicly!)
    const draftCourse = await createCourse(ownerSession, {
      workspaceId: academy.id,
      title: `Secret Draft Course ${runId}`,
      description: 'Internal unpublished curriculum that must never leak to public marketplace.',
      categoryId: langCat.id,
      level: 'Beginner',
    });
    createdCourseIds.push(draftCourse.id);

    // 2. Create two PUBLISHED courses with distinct prices, levels, categories, and delivery modes
    const pubCourseA = await createCourse(ownerSession, {
      workspaceId: academy.id,
      title: `English Fluency Live ${runId}`,
      description: 'Interactive English speaking program with live group clinics.',
      categoryId: langCat.id,
      level: 'Intermediate',
      language: 'en',
      learningObjectives: ['Fluent workplace presentations'],
    });
    const pubCourseB = await createCourse(ownerSession, {
      workspaceId: academy.id,
      title: `TypeScript Architecture ${runId}`,
      description: 'Self-paced backend engineering course with PostgreSQL.',
      categoryId: engCat.id,
      level: 'Advanced',
      language: 'en',
    });
    createdCourseIds.push(pubCourseA.id, pubCourseB.id);

    // Add both a free preview lesson and a PRIVATE paid lesson to pubCourseA
    const secA = await createSection(ownerSession, { courseId: pubCourseA.id, title: 'Module 1' });
    await createLesson(ownerSession, {
      sectionId: secA.id,
      title: 'Public Welcome Video',
      type: 'VIDEO',
      videoAssetId: 'public_preview_vid_01',
      isFreePreview: true,
    });
    await createLesson(ownerSession, {
      sectionId: secA.id,
      title: 'Paid Secret Lesson',
      type: 'VIDEO',
      videoAssetId: 'SECRET_PRIVATE_VIDEO_KEY',
      contentMarkdown: 'SECRET_PAID_TRANSCRIPT',
      isFreePreview: false,
    });

    const secB = await createSection(ownerSession, { courseId: pubCourseB.id, title: 'Module 1' });
    await createLesson(ownerSession, {
      sectionId: secB.id,
      title: 'Schema Intro',
      type: 'TEXT',
      contentMarkdown: 'Intro content',
      isFreePreview: true,
    });

    // Moderate & publish both courses
    for (const c of [pubCourseA, pubCourseB]) {
      await submitCourseForReview(ownerSession, { courseId: c.id });
      await moderateCourse(modSession, { courseId: c.id, decision: 'APPROVED' });
      await publishApprovedCourse(ownerSession, { courseId: c.id });
    }

    // Create public offerings + 1 DRAFT offering (must be hidden publicly)
    const offAOpen = await createOffering(ownerSession, {
      courseId: pubCourseA.id,
      label: 'Small Group (Max 8)',
      deliveryMode: 'GROUP_LIVE',
      priceMinor: 12000,
      currency: 'USD',
      maxCapacity: 8,
      startsAt: new Date('2027-03-01T00:00:00Z'),
      endsAt: new Date('2027-04-30T00:00:00Z'),
    });
    await updateOfferingStatus(ownerSession, {
      offeringId: offAOpen.id,
      status: 'OPEN_FOR_ENROLLMENT',
    });

    // Draft offering on published course must NOT appear publicly
    await createOffering(ownerSession, {
      courseId: pubCourseA.id,
      label: 'Internal Draft Offering',
      deliveryMode: 'SELF_PACED',
      priceMinor: 500,
      currency: 'USD',
    });

    const offBOpen = await createOffering(ownerSession, {
      courseId: pubCourseB.id,
      label: 'Self-Paced Track',
      deliveryMode: 'SELF_PACED',
      priceMinor: 2900,
      currency: 'USD',
    });
    await updateOfferingStatus(ownerSession, {
      offeringId: offBOpen.id,
      status: 'OPEN_FOR_ENROLLMENT',
    });

    // TEST 1: Draft course is hidden from search and detail lookup
    expect(await getPublicCourseDetailsBySlug(draftCourse.slug)).toBeNull();
    const draftSearch = await searchMarketplaceCourses({ q: `Secret Draft Course ${runId}` });
    expect(draftSearch.items).toHaveLength(0);

    // TEST 2: Private lesson content & draft offerings are stripped on public Course Details
    const pubDetail = await getPublicCourseDetailsBySlug(pubCourseA.slug);
    expect(pubDetail).not.toBeNull();
    const lessons = pubDetail!.course.sections[0]!.lessons;
    const previewLes = lessons.find((l) => l.isFreePreview)!;
    const privateLes = lessons.find((l) => !l.isFreePreview)!;
    expect(previewLes.previewVideoAssetId).toBe('public_preview_vid_01');
    expect(privateLes.previewVideoAssetId).toBeNull();
    expect(privateLes.previewContentMarkdown).toBeNull();
    expect(pubDetail!.course.offerings).toHaveLength(1); // Draft offering hidden!

    // TEST 3: Keyword search, deliveryMode, price range, category, and academy filters
    const groupOnly = await searchMarketplaceCourses({
      q: runId,
      deliveryMode: 'GROUP_LIVE',
      minPriceMinor: 10000,
      maxPriceMinor: 15000,
      academySlug: academy.slug,
      availableOnly: true,
    });
    expect(groupOnly.items.map((i) => i.id)).toEqual([pubCourseA.id]);

    // TEST 4: Pagination & price sorting across both published courses
    const page1 = await searchMarketplaceCourses({
      q: runId,
      sort: 'price_asc',
      page: 1,
      pageSize: 1,
    });
    expect(page1.meta.total).toBe(2);
    expect(page1.meta.hasNextPage).toBe(true);
    expect(page1.items[0]!.id).toBe(pubCourseB.id); // $29 < $120

    const page2 = await searchMarketplaceCourses({
      q: runId,
      sort: 'price_asc',
      page: 2,
      pageSize: 1,
    });
    expect(page2.items[0]!.id).toBe(pubCourseA.id);

    // TEST 5: Verified student review updates avgRating & supports minRating filter
    await expect(
      upsertCourseReview(outsiderSession, { courseId: pubCourseA.id, rating: 5, comment: 'Fake!' })
    ).rejects.toThrow(AppError);

    await reserveOfferingSeat(studentSession, {
      offeringId: offAOpen.id,
      confirmImmediately: true,
    });
    await upsertCourseReview(studentSession, {
      courseId: pubCourseA.id,
      rating: 5,
      comment: 'Excellent live speaking sessions!',
    });

    const highRated = await searchMarketplaceCourses({ q: runId, minRating: 4.5 });
    expect(highRated.items.map((i) => i.id)).toEqual([pubCourseA.id]);

    // TEST 6: Public Instructor & Academy profiles expose only published data (no private email)
    const instProfile = await getPublicInstructorProfile(`tariq-${runId}`);
    expect(instProfile?.taughtOfferings).toHaveLength(2);
    expect('email' in (instProfile ?? {})).toBe(false);

    const acadProfile = await getPublicAcademyProfile(academy.slug);
    expect(acadProfile?.courses).toHaveLength(2); // Draft course excluded!
  });
});
