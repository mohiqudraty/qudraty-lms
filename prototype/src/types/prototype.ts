export type DeliveryFormat =
  | 'SELF_PACED'
  | 'SMALL_GROUP'
  | 'LARGE_GROUP'
  | 'COHORT'
  | 'ONE_TO_ONE'
  | 'HYBRID';

export type CourseStatus = 'DRAFT' | 'IN_REVIEW' | 'CHANGES_REQUESTED' | 'PUBLISHED' | 'REJECTED';

export interface Lesson {
  id: string;
  title: string;
  type: 'VIDEO' | 'TEXT' | 'QUIZ' | 'ASSIGNMENT';
  durationMinutes: number;
  isFreePreview?: boolean;
}

export interface CourseModule {
  id: string;
  title: string;
  lessons: Lesson[];
}

export interface CourseOffering {
  id: string;
  courseId: string;
  label: string;
  format: DeliveryFormat;
  instructorId: string;
  instructorName: string;
  priceUsd: number;
  maxCapacity: number | null; // null = unlimited (Self-Paced)
  enrolledCount: number;
  scheduleSummary: string;
  startDate: string;
  status: 'OPEN' | 'FULL' | 'IN_PROGRESS' | 'DRAFT';
}

export interface Course {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  language: string;
  workspaceType: 'INDIVIDUAL' | 'ACADEMY';
  workspaceId: string;
  workspaceName: string;
  leadInstructorId: string;
  leadInstructorName: string;
  status: CourseStatus;
  reviewFeedback?: string;
  modules: CourseModule[];
  rating: number;
}

export interface AvailabilitySlot {
  id: string;
  instructorId: string;
  dayOfWeek: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';
  startTime: string;
  endTime: string;
  timezone: string;
  isBooked: boolean;
}

export interface StudentEnrollment {
  id: string;
  studentName: string;
  courseId: string;
  offeringId: string;
  offeringLabel: string;
  format: DeliveryFormat;
  progressPercent: number;
  attendancePercent: number;
  completedLessonIds: string[];
  nextSession?: string;
  certificateEarned: boolean;
}

export interface AssignmentItem {
  id: string;
  courseId: string;
  courseTitle: string;
  title: string;
  dueDate: string;
  status: 'PENDING' | 'SUBMITTED' | 'GRADED';
  score?: string;
  feedback?: string;
}

export interface AcademyInstructor {
  id: string;
  name: string;
  email: string;
  specialty: string;
  status: 'ACTIVE' | 'INVITED';
  assignedCoursesCount: number;
}

export interface AcademyStaffMember {
  id: string;
  name: string;
  email: string;
  role: 'ACADEMY_OWNER' | 'ACADEMY_ADMIN' | 'ACADEMY_STAFF';
  permissions: {
    manageSchedules: boolean;
    manageRosters: boolean;
    manageCourses: boolean;
    postAnnouncements: boolean;
    viewAnalytics: boolean;
  };
}

export interface InstructorApplication {
  id: string;
  applicantName: string;
  type: 'INDIVIDUAL_INSTRUCTOR' | 'ACADEMY';
  specialty: string;
  submittedAt: string;
  status: 'PENDING' | 'APPROVED' | 'CHANGES_REQUESTED' | 'REJECTED';
}

export interface PaymentLedgerItem {
  id: string;
  date: string;
  studentName: string;
  offeringLabel: string;
  workspaceName: string;
  grossUsd: number;
  commissionUsd: number;
  netWorkspaceUsd: number;
  status: 'PENDING_ESCROW' | 'AVAILABLE' | 'REFUNDED' | 'PAID_OUT';
}
