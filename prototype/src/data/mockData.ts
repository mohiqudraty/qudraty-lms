import type {
  AcademyInstructor,
  AcademyStaffMember,
  AssignmentItem,
  AvailabilitySlot,
  Course,
  CourseOffering,
  InstructorApplication,
  PaymentLedgerItem,
  StudentEnrollment,
} from '../types/prototype';

export const INITIAL_COURSES: Course[] = [
  {
    id: 'course-english-speaking',
    title: 'English Speaking Masterclass',
    subtitle: 'Build fluent workplace & academic speaking confidence with structured drills and live clinics.',
    category: 'Language & Communication',
    level: 'Intermediate',
    language: 'English',
    workspaceType: 'INDIVIDUAL',
    workspaceId: 'ws-tariq',
    workspaceName: 'Tariq Rahman Studio',
    leadInstructorId: 'inst-tariq',
    leadInstructorName: 'Tariq Rahman',
    status: 'PUBLISHED',
    rating: 4.9,
    modules: [
      {
        id: 'mod-1',
        title: 'Module 1: Pronunciation & Articulation Foundations',
        lessons: [
          { id: 'les-1', title: 'Course Orientation & Speaking Diagnostic', type: 'VIDEO', durationMinutes: 12, isFreePreview: true },
          { id: 'les-2', title: 'Intonation Patterns for Clear Explanations', type: 'VIDEO', durationMinutes: 18 },
          { id: 'les-3', title: 'Diagnostic Audio Submission', type: 'ASSIGNMENT', durationMinutes: 15 },
        ],
      },
      {
        id: 'mod-2',
        title: 'Module 2: Real-World Conversation & Presentation',
        lessons: [
          { id: 'les-4', title: 'Structuring 2-Minute Answers Under Pressure', type: 'VIDEO', durationMinutes: 22 },
          { id: 'les-5', title: 'Live Speaking Clinic Guidelines', type: 'TEXT', durationMinutes: 8 },
          { id: 'les-6', title: 'Fluency Checkpoint Quiz', type: 'QUIZ', durationMinutes: 10 },
        ],
      },
    ],
  },
  {
    id: 'course-fullstack-ts',
    title: 'Production Full-Stack TypeScript',
    subtitle: 'Design modular web applications with Next.js, PostgreSQL, and Prisma ORM.',
    category: 'Software Engineering',
    level: 'Advanced',
    language: 'English',
    workspaceType: 'ACADEMY',
    workspaceId: 'ws-apex-academy',
    workspaceName: 'Apex Tech Academy',
    leadInstructorId: 'inst-nadia',
    leadInstructorName: 'Nadia Karim',
    status: 'PUBLISHED',
    rating: 4.8,
    modules: [
      {
        id: 'mod-fs-1',
        title: 'Module 1: Domain Modeling & Relational Design',
        lessons: [
          { id: 'les-fs-1', title: 'Why Modular Monoliths Scale Cleanly', type: 'VIDEO', durationMinutes: 20, isFreePreview: true },
          { id: 'les-fs-2', title: 'Designing Normalized PostgreSQL Schemas', type: 'VIDEO', durationMinutes: 28 },
        ],
      },
    ],
  },
  {
    id: 'course-ielts-writing',
    title: 'IELTS Academic Writing Band 8 Blueprint',
    subtitle: 'Task 1 data commentary and Task 2 argumentative essay mastery.',
    category: 'Test Preparation',
    level: 'Intermediate',
    language: 'English',
    workspaceType: 'INDIVIDUAL',
    workspaceId: 'ws-tariq',
    workspaceName: 'Tariq Rahman Studio',
    leadInstructorId: 'inst-tariq',
    leadInstructorName: 'Tariq Rahman',
    status: 'IN_REVIEW',
    rating: 0,
    modules: [
      {
        id: 'mod-iw-1',
        title: 'Module 1: Task 2 Essay Architecture',
        lessons: [
          { id: 'les-iw-1', title: 'Thesis Statements & Paragraph Cohesion', type: 'VIDEO', durationMinutes: 16, isFreePreview: true },
          { id: 'les-iw-2', title: 'Practice Essay #1', type: 'ASSIGNMENT', durationMinutes: 40 },
        ],
      },
    ],
  },
];

export const INITIAL_OFFERINGS: CourseOffering[] = [
  {
    id: 'off-eng-small',
    courseId: 'course-english-speaking',
    label: 'Small Group Intensive (Max 8)',
    format: 'SMALL_GROUP',
    instructorId: 'inst-tariq',
    instructorName: 'Tariq Rahman',
    priceUsd: 120,
    maxCapacity: 8,
    enrolledCount: 6,
    scheduleSummary: 'Tue & Thu · 19:00 UTC+6 (8 Weeks)',
    startDate: '2027-01-12',
    status: 'OPEN',
  },
  {
    id: 'off-eng-large',
    courseId: 'course-english-speaking',
    label: 'Large Group Live Batch (Max 50)',
    format: 'LARGE_GROUP',
    instructorId: 'inst-tariq',
    instructorName: 'Tariq Rahman',
    priceUsd: 49,
    maxCapacity: 50,
    enrolledCount: 34,
    scheduleSummary: 'Sat · 15:00 UTC+6 (8 Weeks)',
    startDate: '2027-01-16',
    status: 'OPEN',
  },
  {
    id: 'off-eng-1on1',
    courseId: 'course-english-speaking',
    label: 'Private 1-on-1 Coaching Slot',
    format: 'ONE_TO_ONE',
    instructorId: 'inst-tariq',
    instructorName: 'Tariq Rahman',
    priceUsd: 35,
    maxCapacity: 1,
    enrolledCount: 0,
    scheduleSummary: 'Book from instructor open availability',
    startDate: 'Flexible',
    status: 'OPEN',
  },
  {
    id: 'off-eng-self',
    courseId: 'course-english-speaking',
    label: 'Self-Paced Recorded Track',
    format: 'SELF_PACED',
    instructorId: 'inst-tariq',
    instructorName: 'Tariq Rahman',
    priceUsd: 29,
    maxCapacity: null,
    enrolledCount: 142,
    scheduleSummary: 'On-demand recorded lessons + quizzes',
    startDate: 'Immediate Access',
    status: 'OPEN',
  },
  {
    id: 'off-eng-hybrid',
    courseId: 'course-english-speaking',
    label: 'Hybrid Track (Recorded + Weekly Clinic)',
    format: 'HYBRID',
    instructorId: 'inst-tariq',
    instructorName: 'Tariq Rahman',
    priceUsd: 79,
    maxCapacity: 20,
    enrolledCount: 14,
    scheduleSummary: 'Self-paced videos + Sun 20:00 UTC+6 Live Clinic',
    startDate: '2027-01-17',
    status: 'OPEN',
  },
  {
    id: 'off-fs-cohort',
    courseId: 'course-fullstack-ts',
    label: 'Winter Engineering Cohort (Max 30)',
    format: 'COHORT',
    instructorId: 'inst-nadia',
    instructorName: 'Nadia Karim',
    priceUsd: 199,
    maxCapacity: 30,
    enrolledCount: 22,
    scheduleSummary: 'Mon & Wed · 20:00 UTC+6 (10 Weeks)',
    startDate: '2027-01-18',
    status: 'OPEN',
  },
];

export const INITIAL_AVAILABILITY: AvailabilitySlot[] = [
  { id: 'slot-1', instructorId: 'inst-tariq', dayOfWeek: 'Mon', startTime: '18:00', endTime: '19:00', timezone: 'UTC+6', isBooked: false },
  { id: 'slot-2', instructorId: 'inst-tariq', dayOfWeek: 'Wed', startTime: '19:00', endTime: '20:00', timezone: 'UTC+6', isBooked: true },
  { id: 'slot-3', instructorId: 'inst-tariq', dayOfWeek: 'Fri', startTime: '16:00', endTime: '17:00', timezone: 'UTC+6', isBooked: false },
];

export const INITIAL_ENROLLMENTS: StudentEnrollment[] = [
  {
    id: 'enr-1',
    studentName: 'Amina Chowdhury',
    courseId: 'course-english-speaking',
    offeringId: 'off-eng-small',
    offeringLabel: 'Small Group Intensive (Max 8)',
    format: 'SMALL_GROUP',
    progressPercent: 67,
    attendancePercent: 100,
    completedLessonIds: ['les-1', 'les-2', 'les-4', 'les-5'],
    nextSession: 'Thu, Dec 19 · 19:00 UTC+6 (Live Clinic #4)',
    certificateEarned: false,
  },
  {
    id: 'enr-2',
    studentName: 'Amina Chowdhury',
    courseId: 'course-fullstack-ts',
    offeringId: 'off-fs-cohort',
    offeringLabel: 'Winter Engineering Cohort (Max 30)',
    format: 'COHORT',
    progressPercent: 100,
    attendancePercent: 95,
    completedLessonIds: ['les-fs-1', 'les-fs-2'],
    nextSession: 'Completed — Certificate Ready',
    certificateEarned: true,
  },
];

export const INITIAL_ASSIGNMENTS: AssignmentItem[] = [
  {
    id: 'asg-1',
    courseId: 'course-english-speaking',
    courseTitle: 'English Speaking Masterclass',
    title: 'Diagnostic Audio Submission (2-Min Intro)',
    dueDate: '2026-12-22',
    status: 'PENDING',
  },
  {
    id: 'asg-2',
    courseId: 'course-fullstack-ts',
    courseTitle: 'Production Full-Stack TypeScript',
    title: 'Normalized ERD & Prisma Schema Review',
    dueDate: '2026-12-10',
    status: 'GRADED',
    score: '94 / 100',
    feedback: 'Clean separation of workspace tenancy and transactional booking constraints.',
  },
];

export const INITIAL_ACADEMY_INSTRUCTORS: AcademyInstructor[] = [
  { id: 'inst-nadia', name: 'Nadia Karim', email: 'nadia@apextech.edu', specialty: 'Full-Stack TypeScript', status: 'ACTIVE', assignedCoursesCount: 2 },
  { id: 'inst-sami', name: 'Samiul Haque', email: 'sami@apextech.edu', specialty: 'Cloud & PostgreSQL', status: 'ACTIVE', assignedCoursesCount: 1 },
];

export const INITIAL_ACADEMY_STAFF: AcademyStaffMember[] = [
  {
    id: 'staff-1',
    name: 'Farhana Islam',
    email: 'farhana@apextech.edu',
    role: 'ACADEMY_OWNER',
    permissions: { manageSchedules: true, manageRosters: true, manageCourses: true, postAnnouncements: true, viewAnalytics: true },
  },
  {
    id: 'staff-2',
    name: 'Rafiq Ahmed',
    email: 'rafiq@apextech.edu',
    role: 'ACADEMY_STAFF',
    permissions: { manageSchedules: true, manageRosters: true, manageCourses: false, postAnnouncements: true, viewAnalytics: false },
  },
];

export const INITIAL_APPLICATIONS: InstructorApplication[] = [
  { id: 'app-1', applicantName: 'Dr. Imran Hossain', type: 'INDIVIDUAL_INSTRUCTOR', specialty: 'Data Science & Python', submittedAt: '2026-12-15', status: 'PENDING' },
  { id: 'app-2', applicantName: 'BrightPath Language Institute', type: 'ACADEMY', specialty: 'English & IELTS Prep', submittedAt: '2026-12-16', status: 'PENDING' },
];

export const INITIAL_LEDGER: PaymentLedgerItem[] = [
  { id: 'tx-101', date: '2026-12-14', studentName: 'Amina Chowdhury', offeringLabel: 'Small Group Intensive (Max 8)', workspaceName: 'Tariq Rahman Studio', grossUsd: 120, commissionUsd: 18, netWorkspaceUsd: 102, status: 'PENDING_ESCROW' },
  { id: 'tx-102', date: '2026-12-10', studentName: 'Zayed Hasan', offeringLabel: 'Winter Engineering Cohort (Max 30)', workspaceName: 'Apex Tech Academy', grossUsd: 199, commissionUsd: 29.85, netWorkspaceUsd: 169.15, status: 'AVAILABLE' },
  { id: 'tx-103', date: '2026-12-03', studentName: 'Rina Akter', offeringLabel: 'Large Group Live Batch (Max 50)', workspaceName: 'Tariq Rahman Studio', grossUsd: 49, commissionUsd: 7.35, netWorkspaceUsd: 41.65, status: 'PAID_OUT' },
];
