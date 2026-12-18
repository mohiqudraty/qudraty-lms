import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/lib/crypto';

const db = new PrismaClient();

async function upsertCategory(name: string, slug: string, parentId?: string) {
  return db.category.upsert({
    where: { slug },
    create: { name, slug, parentId: parentId ?? null },
    update: { name, parentId: parentId ?? null },
  });
}

async function main() {
  const demoPassword = process.env.SEED_DEMO_PASSWORD || `QudratyDemo!${Date.now()}`;
  const passwordHash = await hashPassword(demoPassword);

  // 1. Categories & Subcategories
  const catLang = await upsertCategory('Languages & Communication', 'languages-communication');
  const catEnglish = await upsertCategory('English Speaking & IELTS', 'english-speaking-ielts', catLang.id);
  const catTech = await upsertCategory('Software Engineering', 'software-engineering');
  const catWeb = await upsertCategory('Full-Stack Web Development', 'full-stack-web', catTech.id);
  const catDesign = await upsertCategory('UI/UX & Product Design', 'ui-ux-product-design');
  const catBusiness = await upsertCategory('Business & Digital Marketing', 'business-digital-marketing');

  // 2. Realistic Users (Super Admin, Verified Instructors, Academy Owner, Enrolled Students)
  const admin = await db.user.upsert({
    where: { email: 'admin@qudraty.academy' },
    create: {
      email: 'admin@qudraty.academy',
      fullName: 'Mohiuddin Qudraty',
      passwordHash,
      bio: 'Founder & Platform Administrator at Qudraty LMS.',
      timezone: 'Asia/Dhaka',
      emailVerified: new Date(),
      platformRoles: { create: [{ role: 'SUPER_ADMIN' }, { role: 'FINANCE_ADMIN' }, { role: 'COURSE_MODERATOR' }] },
    },
    update: {},
  });

  const instSarah = await db.user.upsert({
    where: { email: 'sarah.rahman@qudraty.academy' },
    create: {
      email: 'sarah.rahman@qudraty.academy',
      fullName: 'Dr. Sarah Rahman',
      passwordHash,
      bio: 'CELTA-certified English communication coach with 11+ years training IELTS Band 8+ speakers and corporate leaders.',
      timezone: 'Asia/Dhaka',
      emailVerified: new Date(),
      platformRoles: { create: { role: 'STUDENT' } },
      instructorProfile: {
        create: {
          handle: 'dr-sarah-rahman',
          headline: 'CELTA English Speaking & IELTS Band 8+ Coach',
          bio: 'Former British Council speaking examiner specializing in small-group fluency cohorts and executive 1-on-1 coaching.',
          isVerified: true,
        },
      },
    },
    update: {},
  });

  const instTariq = await db.user.upsert({
    where: { email: 'tariq.hassan@qudraty.academy' },
    create: {
      email: 'tariq.hassan@qudraty.academy',
      fullName: 'Tariq Al-Hassan',
      passwordHash,
      bio: 'Principal Full-Stack Engineer (TypeScript, Next.js, PostgreSQL) and mentor to 4,200+ developers.',
      timezone: 'UTC',
      emailVerified: new Date(),
      platformRoles: { create: { role: 'STUDENT' } },
      instructorProfile: {
        create: {
          handle: 'tariq-al-hassan',
          headline: 'Principal Full-Stack TypeScript & System Design Mentor',
          bio: '10 years architecting SaaS platforms in fintech and edtech. Focuses on real-world production projects.',
          isVerified: true,
        },
      },
    },
    update: {},
  });

  const instNadia = await db.user.upsert({
    where: { email: 'nadia.karim@qudraty.academy' },
    create: {
      email: 'nadia.karim@qudraty.academy',
      fullName: 'Nadia Karim',
      passwordHash,
      bio: 'Lead Product Designer & Design Systems Architect helping designers build Figma-to-code portfolios.',
      timezone: 'Europe/London',
      emailVerified: new Date(),
      platformRoles: { create: { role: 'STUDENT' } },
      instructorProfile: {
        create: {
          handle: 'nadia-karim',
          headline: 'Lead Product Designer & SaaS Design Systems Instructor',
          bio: 'Designed enterprise SaaS products across London and Dubai. Teaches hands-on Figma, UX research, and responsive systems.',
          isVerified: true,
        },
      },
    },
    update: {},
  });

  const studentAmina = await db.user.upsert({
    where: { email: 'amina.chowdhury@example.com' },
    create: {
      email: 'amina.chowdhury@example.com',
      fullName: 'Amina Chowdhury',
      passwordHash,
      timezone: 'Asia/Dhaka',
      emailVerified: new Date(),
      platformRoles: { create: { role: 'STUDENT' } },
    },
    update: {},
  });

  const studentRafiq = await db.user.upsert({
    where: { email: 'rafiq.islam@example.com' },
    create: {
      email: 'rafiq.islam@example.com',
      fullName: 'Rafiqul Islam',
      passwordHash,
      timezone: 'Asia/Dhaka',
      emailVerified: new Date(),
      platformRoles: { create: { role: 'STUDENT' } },
    },
    update: {},
  });

  // 3. Workspaces (Individual Instructor + Verified Academy)
  const wsSarah = await db.workspace.upsert({
    where: { slug: 'sarah-english-studio' },
    create: {
      type: 'INDIVIDUAL',
      name: 'Dr. Sarah English Studio',
      slug: 'sarah-english-studio',
      description: 'Boutique English fluency, IELTS preparation, and executive speaking cohorts.',
      ownerId: instSarah.id,
      isVerified: true,
      commissionRateBps: 1500,
      memberships: {
        create: { userId: instSarah.id, role: 'ACADEMY_OWNER', status: 'ACTIVE' },
      },
    },
    update: {},
  });

  const wsAcademy = await db.workspace.upsert({
    where: { slug: 'qudraty-tech-academy' },
    create: {
      type: 'ACADEMY',
      name: 'Qudraty Tech & Design Academy',
      slug: 'qudraty-tech-academy',
      description: 'Multi-instructor software engineering, UI/UX design, and digital product academy delivering live cohorts and career mentorship.',
      ownerId: instTariq.id,
      isVerified: true,
      commissionRateBps: 1800,
      memberships: {
        create: [
          { userId: instTariq.id, role: 'ACADEMY_OWNER', status: 'ACTIVE' },
          { userId: instNadia.id, role: 'ACADEMY_INSTRUCTOR', status: 'ACTIVE' },
        ],
      },
    },
    update: {},
  });

  // 4. Course 1 — Flagship English Speaking Masterclass (ALL 5 Delivery Modes!)
  const courseEnglish = await db.course.upsert({
    where: { slug: 'english-speaking-masterclass' },
    create: {
      workspaceId: wsSarah.id,
      categoryId: catLang.id,
      subcategoryId: catEnglish.id,
      createdById: instSarah.id,
      title: 'English Speaking Masterclass: Fluency, Pronunciation & Confidence',
      slug: 'english-speaking-masterclass',
      subtitle:
        'Master natural spoken English through live speaking drills, real-time pronunciation feedback, and structured weekly frameworks.',
      description:
        'Designed for university students, job seekers, and working professionals who understand English but hesitate when speaking. Choose the learning format that fits your schedule: an intimate 8-person live speaking batch, a 50-person interactive workshop batch, private 1-on-1 coaching, self-paced HD lessons, or hybrid mentorship.',
      level: 'INTERMEDIATE',
      language: 'en',
      learningObjectives: [
        'Speak naturally in interviews, presentations, and international meetings without translating mentally',
        'Correct the 12 most common pronunciation and intonation habits',
        'Answer IELTS Speaking Part 2 & 3 prompts with structured Band 8+ vocabulary',
        'Build a sustainable daily 20-minute speaking practice routine',
      ],
      requirements: ['Basic reading and listening comprehension in English (A2/B1+)'],
      targetAudience: ['Students, professionals, and IELTS candidates targeting confident spoken fluency'],
      status: 'PUBLISHED',
      avgRating: 4.9,
      reviewCount: 2,
      sections: {
        create: [
          {
            title: 'Module 1: Breaking Hesitation & Core Pronunciation',
            position: 1,
            lessons: {
              create: [
                {
                  title: 'Free Preview: The 3-Step Fluency Framework',
                  description: 'How to think directly in English phrases instead of word-by-word translation.',
                  type: 'VIDEO',
                  position: 1,
                  durationSeconds: 740,
                  videoAssetId: 'demo-english-intro-01',
                  isFreePreview: true,
                },
                {
                  title: 'Word Stress, Connected Speech & Natural Rhythm',
                  description: 'Practical audio drills for sounding clear and natural in global conversations.',
                  type: 'TEXT',
                  position: 2,
                  contentMarkdown:
                    '## Connected Speech Rules\n\n1. **Linking consonant to vowel:** *turn off* → *tur-noff*.\n2. **Sentence stress:** Emphasize content words (nouns, main verbs, adjectives) and reduce function words.\n3. **Daily 10-minute shadowing drill:** Record yourself for 2 minutes and compare rhythm.',
                  isFreePreview: false,
                },
              ],
            },
          },
          {
            title: 'Module 2: Interviews, Presentations & Real-World Scenarios',
            position: 2,
            lessons: {
              create: [
                {
                  title: 'Structuring Executive & Job Interview Answers (STAR Method)',
                  type: 'VIDEO',
                  position: 1,
                  durationSeconds: 1120,
                  videoAssetId: 'demo-english-star-02',
                  isFreePreview: false,
                },
              ],
            },
          },
        ],
      },
    },
    update: {},
  });

  // Offerings for English Speaking Masterclass (8-seat, 50-seat, 1-on-1, Self-Paced, Hybrid)
  const existingEnglishOfferings = await db.courseOffering.count({
    where: { courseId: courseEnglish.id },
  });

  let englishCohortOfferingId: string;

  if (existingEnglishOfferings === 0) {
    const now = new Date();
    const nextWeek = new Date(now.getTime() + 7 * 86400_000);
    const twoMonths = new Date(now.getTime() + 60 * 86400_000);

    const offSmall = await db.courseOffering.create({
      data: {
        workspaceId: wsSarah.id,
        courseId: courseEnglish.id,
        instructorId: instSarah.id,
        label: 'Small Group Batch — Max 8 Learners',
        description: 'Intimate 8-seat live speaking cohort with individualized pronunciation feedback every session.',
        deliveryMode: 'GROUP_LIVE',
        priceMinor: 7900,
        currency: 'USD',
        maxCapacity: 8,
        minEnrollment: 3,
        startsAt: nextWeek,
        endsAt: twoMonths,
        timezone: 'Asia/Dhaka',
        refundPolicy: '100% refund up to 48 hours before the first live session.',
        status: 'OPEN_FOR_ENROLLMENT',
      },
    });
    englishCohortOfferingId = offSmall.id;

    await db.courseOffering.createMany({
      data: [
        {
          workspaceId: wsSarah.id,
          courseId: courseEnglish.id,
          instructorId: instSarah.id,
          label: 'Large Group Live Batch — Max 50 Learners',
          description: 'Interactive weekly live workshops, breakout speaking rooms, and Q&A.',
          deliveryMode: 'COHORT',
          priceMinor: 3900,
          currency: 'USD',
          maxCapacity: 50,
          startsAt: nextWeek,
          endsAt: twoMonths,
          timezone: 'Asia/Dhaka',
          status: 'OPEN_FOR_ENROLLMENT',
        },
        {
          workspaceId: wsSarah.id,
          courseId: courseEnglish.id,
          instructorId: instSarah.id,
          label: 'Private 1-on-1 Executive Coaching',
          description: 'Book flexible 60-minute private speaking sessions directly from Dr. Sarah’s calendar.',
          deliveryMode: 'ONE_TO_ONE',
          priceMinor: 4500,
          currency: 'USD',
          maxCapacity: 1,
          timezone: 'Asia/Dhaka',
          status: 'OPEN_FOR_ENROLLMENT',
        },
        {
          workspaceId: wsSarah.id,
          courseId: courseEnglish.id,
          instructorId: instSarah.id,
          label: 'Self-Paced Recorded Track',
          description: 'Lifetime access to all HD lessons, workbooks, and speaking templates.',
          deliveryMode: 'SELF_PACED',
          priceMinor: 2500,
          currency: 'USD',
          maxCapacity: null,
          timezone: 'UTC',
          status: 'OPEN_FOR_ENROLLMENT',
        },
        {
          workspaceId: wsSarah.id,
          courseId: courseEnglish.id,
          instructorId: instSarah.id,
          label: 'Hybrid Track (Recorded + Bi-Weekly Live Clinics)',
          description: 'Study lessons on your own schedule and join bi-weekly live speaking clinics.',
          deliveryMode: 'HYBRID',
          priceMinor: 5500,
          currency: 'USD',
          maxCapacity: 25,
          startsAt: nextWeek,
          endsAt: twoMonths,
          timezone: 'Asia/Dhaka',
          status: 'OPEN_FOR_ENROLLMENT',
        },
      ],
    });

    // Live session for the small group cohort
    await db.session.create({
      data: {
        offeringId: offSmall.id,
        instructorId: instSarah.id,
        title: 'Week 1 Live Speaking Clinic: Introductions & Fluency Warmup',
        description: 'Interactive breakout drills and personalized pronunciation baseline.',
        startsAt: new Date(now.getTime() + 3 * 86400_000),
        endsAt: new Date(now.getTime() + 3 * 86400_000 + 90 * 60_000),
        meetingJoinUrl: 'https://meet.google.com/qudraty-english-demo',
        status: 'SCHEDULED',
      },
    });
  } else {
    const firstOff = await db.courseOffering.findFirstOrThrow({
      where: { courseId: courseEnglish.id },
    });
    englishCohortOfferingId = firstOff.id;
  }

  // 5. Course 2 — Production Next.js, TypeScript & PostgreSQL SaaS Engineering
  const courseFullstack = await db.course.upsert({
    where: { slug: 'production-nextjs-typescript-postgresql-saas' },
    create: {
      workspaceId: wsAcademy.id,
      categoryId: catTech.id,
      subcategoryId: catWeb.id,
      createdById: instTariq.id,
      title: 'Production Next.js, TypeScript & PostgreSQL SaaS Architecture',
      slug: 'production-nextjs-typescript-postgresql-saas',
      subtitle:
        'Architect and ship multi-tenant SaaS systems with Next.js App Router, Prisma, PostgreSQL transactions, RBAC, and automated testing.',
      description:
        'Move beyond tutorial CRUD apps. Build production-grade relational schemas, concurrency-safe booking engines, idempotent payment webhooks, strict TypeScript validation, and Playwright E2E test suites.',
      level: 'ADVANCED',
      language: 'en',
      learningObjectives: [
        'Design normalized PostgreSQL schemas with exclusion constraints and partial unique indexes',
        'Implement multi-workspace RBAC and database-backed opaque session authentication',
        'Build idempotent payment webhooks and append-only financial ledgers',
        'Ship with automated Vitest integration tests and Playwright E2E checks',
      ],
      requirements: ['Comfortable with JavaScript/TypeScript and React fundamentals'],
      targetAudience: ['Mid-level developers and aspiring senior full-stack engineers'],
      status: 'PUBLISHED',
      avgRating: 4.8,
      reviewCount: 1,
      sections: {
        create: [
          {
            title: 'Section 1: Modular Monolith & Relational Schema Design',
            position: 1,
            lessons: {
              create: [
                {
                  title: 'Free Preview: Modular Monolith Boundaries in Next.js App Router',
                  type: 'VIDEO',
                  position: 1,
                  durationSeconds: 920,
                  videoAssetId: 'demo-nextjs-arch-01',
                  isFreePreview: true,
                },
                {
                  title: 'PostgreSQL Concurrency: SELECT FOR UPDATE & btree_gist',
                  type: 'TEXT',
                  position: 2,
                  contentMarkdown:
                    '## Preventing Overbooking at the Database Layer\n\nApplication-level checks alone fail under concurrent requests. Always combine row-level locks (`FOR UPDATE`) with PostgreSQL unique/exclusion constraints.',
                  isFreePreview: false,
                },
              ],
            },
          },
        ],
      },
    },
    update: {},
  });

  if ((await db.courseOffering.count({ where: { courseId: courseFullstack.id } })) === 0) {
    await db.courseOffering.createMany({
      data: [
        {
          workspaceId: wsAcademy.id,
          courseId: courseFullstack.id,
          instructorId: instTariq.id,
          label: 'Engineering Cohort — Max 20 Developers',
          description: '8-week live architecture reviews, PR critiques, and production capstone.',
          deliveryMode: 'COHORT',
          priceMinor: 14900,
          currency: 'USD',
          maxCapacity: 20,
          startsAt: new Date(Date.now() + 10 * 86400_000),
          endsAt: new Date(Date.now() + 66 * 86400_000),
          timezone: 'UTC',
          status: 'OPEN_FOR_ENROLLMENT',
        },
        {
          workspaceId: wsAcademy.id,
          courseId: courseFullstack.id,
          instructorId: instTariq.id,
          label: 'Self-Paced Pro Access',
          description: 'All HD architecture lectures, source templates, and testing labs.',
          deliveryMode: 'SELF_PACED',
          priceMinor: 6900,
          currency: 'USD',
          maxCapacity: null,
          timezone: 'UTC',
          status: 'OPEN_FOR_ENROLLMENT',
        },
      ],
    });
  }

  // 6. Course 3 — SaaS UI/UX Design Systems with Figma
  const courseDesign = await db.course.upsert({
    where: { slug: 'saas-ui-ux-design-systems-figma' },
    create: {
      workspaceId: wsAcademy.id,
      categoryId: catDesign.id,
      createdById: instNadia.id,
      title: 'SaaS UI/UX & Accessible Design Systems in Figma',
      slug: 'saas-ui-ux-design-systems-figma',
      subtitle:
        'Design scalable, WCAG 2.1 AA compliant SaaS dashboards, component libraries, and developer-ready design tokens.',
      description:
        'Learn how senior product designers structure color tokens, typography scales, responsive dashboards, and interactive Figma prototypes that engineers love implementing.',
      level: 'BEGINNER',
      language: 'en',
      learningObjectives: [
        'Build a complete semantic design token system (color, spacing, typography, elevation)',
        'Design complex SaaS tables, modals, multi-step builders, and responsive mobile drawers',
        'Run practical usability reviews and developer handoffs',
      ],
      requirements: ['Free Figma account — no prior SaaS design experience required'],
      targetAudience: ['UI/UX beginners, graphic designers transitioning to product design, and frontend developers'],
      status: 'PUBLISHED',
      avgRating: 5.0,
      reviewCount: 1,
      sections: {
        create: [
          {
            title: 'Section 1: Foundations & WCAG Contrast Systems',
            position: 1,
            lessons: {
              create: [
                {
                  title: 'Free Preview: Anatomy of a Clean B2B SaaS Dashboard',
                  type: 'VIDEO',
                  position: 1,
                  durationSeconds: 680,
                  videoAssetId: 'demo-design-intro-01',
                  isFreePreview: true,
                },
              ],
            },
          },
        ],
      },
    },
    update: {},
  });

  if ((await db.courseOffering.count({ where: { courseId: courseDesign.id } })) === 0) {
    await db.courseOffering.create({
      data: {
        workspaceId: wsAcademy.id,
        courseId: courseDesign.id,
        instructorId: instNadia.id,
        label: 'Live Design Studio — Max 15 Designers',
        description: 'Weekly live Figma critique sessions + portfolio case study review.',
        deliveryMode: 'HYBRID',
        priceMinor: 8900,
        currency: 'USD',
        maxCapacity: 15,
        startsAt: new Date(Date.now() + 14 * 86400_000),
        endsAt: new Date(Date.now() + 56 * 86400_000),
        timezone: 'Europe/London',
        status: 'OPEN_FOR_ENROLLMENT',
      },
    });
  }

  // 7. Course 4 — Growth & Digital Marketing for Creators & Academies
  const courseMarketing = await db.course.upsert({
    where: { slug: 'growth-marketing-for-educators-and-academies' },
    create: {
      workspaceId: wsAcademy.id,
      categoryId: catBusiness.id,
      createdById: instTariq.id,
      title: 'Growth & Digital Marketing for Online Educators & Academies',
      slug: 'growth-marketing-for-educators-and-academies',
      subtitle:
        'Launch profitable course cohorts using ethical content funnels, landing page copywriting, and retention analytics.',
      description:
        'A practical playbook for independent instructors and academy founders looking to attract students, price tiered offerings, and maximize course completion.',
      level: 'BEGINNER',
      language: 'en',
      learningObjectives: [
        'Position your course offerings across self-paced, group cohort, and 1-on-1 tiers',
        'Write high-converting course landing pages and syllabus previews',
      ],
      requirements: ['None'],
      targetAudience: ['Instructors, academy owners, and edtech founders'],
      status: 'PUBLISHED',
      avgRating: 4.7,
      reviewCount: 0,
      sections: {
        create: [
          {
            title: 'Section 1: Tiered Offer Strategy',
            position: 1,
            lessons: {
              create: [
                {
                  title: 'Free Preview: Pricing Self-Paced vs. Cohort vs. 1-on-1',
                  type: 'TEXT',
                  position: 1,
                  contentMarkdown:
                    '## Pricing Ladder\nOffer a low-friction self-paced entry tier, a core group cohort, and a premium 1-on-1 mentorship tier.',
                  isFreePreview: true,
                },
              ],
            },
          },
        ],
      },
    },
    update: {},
  });

  if ((await db.courseOffering.count({ where: { courseId: courseMarketing.id } })) === 0) {
    await db.courseOffering.create({
      data: {
        workspaceId: wsAcademy.id,
        courseId: courseMarketing.id,
        instructorId: instTariq.id,
        label: 'Free Community Starter Course',
        description: 'Enroll for free to experience Qudraty LMS checkout and learning flow instantly.',
        deliveryMode: 'SELF_PACED',
        priceMinor: 0,
        currency: 'USD',
        maxCapacity: null,
        timezone: 'UTC',
        status: 'OPEN_FOR_ENROLLMENT',
      },
    });
  }

  // 8. Realistic Reviews & Completed Enrollment + Verifiable Public Certificate (QUD-2026-DEMO0001)
  const existingEnrollment = await db.enrollment.findFirst({
    where: { studentId: studentAmina.id, offeringId: englishCohortOfferingId },
  });

  const demoEnrollment =
    existingEnrollment ??
    (await db.enrollment.create({
      data: {
        studentId: studentAmina.id,
        offeringId: englishCohortOfferingId,
        status: 'COMPLETED',
        progressPercent: 100,
        courseTitleSnapshot: courseEnglish.title,
        offeringLabelSnapshot: 'Small Group Batch — Max 8 Learners',
      },
    }));

  await db.certificate.upsert({
    where: { verificationCode: 'QUD-2026-DEMO0001' },
    create: {
      enrollmentId: demoEnrollment.id,
      verificationCode: 'QUD-2026-DEMO0001',
      templateKey: 'qudraty-classic',
      studentNameSnapshot: studentAmina.fullName,
      courseTitleSnapshot: courseEnglish.title,
      issuerNameSnapshot: wsSarah.name,
    },
    update: {},
  });

  await db.courseReview.upsert({
    where: { courseId_studentId: { courseId: courseEnglish.id, studentId: studentAmina.id } },
    create: {
      courseId: courseEnglish.id,
      studentId: studentAmina.id,
      rating: 5,
      comment:
        'The 8-person speaking batch completely removed my hesitation. Dr. Sarah’s pronunciation feedback in every live session helped me score Band 8.0 in IELTS Speaking!',
      isVisible: true,
    },
    update: {},
  });

  await db.courseReview.upsert({
    where: { courseId_studentId: { courseId: courseEnglish.id, studentId: studentRafiq.id } },
    create: {
      courseId: courseEnglish.id,
      studentId: studentRafiq.id,
      rating: 5,
      comment:
        'Practical, structured, and genuinely interactive. Best English speaking cohort I have joined.',
      isVisible: true,
    },
    update: {},
  });

  await db.courseReview.upsert({
    where: { courseId_studentId: { courseId: courseFullstack.id, studentId: studentRafiq.id } },
    create: {
      courseId: courseFullstack.id,
      studentId: studentRafiq.id,
      rating: 5,
      comment:
        'Finally a Next.js + PostgreSQL course that teaches real concurrency locks, immutable ledgers, and clean modular architecture.',
      isVisible: true,
    },
    update: {},
  });

  await db.courseReview.upsert({
    where: { courseId_studentId: { courseId: courseDesign.id, studentId: studentAmina.id } },
    create: {
      courseId: courseDesign.id,
      studentId: studentAmina.id,
      rating: 5,
      comment: 'Crystal clear design system methodology with real SaaS dashboard critiques.',
      isVisible: true,
    },
    update: {},
  });

  console.log('✅ Qudraty LMS realistic demo data seeded successfully!', {
    adminEmail: admin.email,
    courses: [courseEnglish.slug, courseFullstack.slug, courseDesign.slug, courseMarketing.slug],
    verifiableCertificate: '/verify/QUD-2026-DEMO0001',
  });
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
