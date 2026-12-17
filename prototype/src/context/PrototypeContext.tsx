import React, { createContext, useContext, useState } from 'react';
import {
  INITIAL_ACADEMY_INSTRUCTORS,
  INITIAL_ACADEMY_STAFF,
  INITIAL_APPLICATIONS,
  INITIAL_ASSIGNMENTS,
  INITIAL_AVAILABILITY,
  INITIAL_COURSES,
  INITIAL_ENROLLMENTS,
  INITIAL_LEDGER,
  INITIAL_OFFERINGS,
} from '../data/mockData';
import type {
  AcademyInstructor,
  AcademyStaffMember,
  AssignmentItem,
  AvailabilitySlot,
  Course,
  CourseOffering,
  CourseStatus,
  DeliveryFormat,
  InstructorApplication,
  Lesson,
  PaymentLedgerItem,
  StudentEnrollment,
} from '../types/prototype';

interface PrototypeContextValue {
  courses: Course[];
  offerings: CourseOffering[];
  availability: AvailabilitySlot[];
  enrollments: StudentEnrollment[];
  assignments: AssignmentItem[];
  academyInstructors: AcademyInstructor[];
  academyStaff: AcademyStaffMember[];
  applications: InstructorApplication[];
  ledger: PaymentLedgerItem[];
  toastMessage: string | null;
  showToast: (msg: string) => void;
  createCourse: (input: { title: string; subtitle: string; category: string; level: Course['level'] }) => string;
  addLessonToCourse: (courseId: string, moduleId: string, lesson: Omit<Lesson, 'id'>) => void;
  submitCourseForReview: (courseId: string) => void;
  createOffering: (input: {
    courseId: string;
    label: string;
    format: DeliveryFormat;
    priceUsd: number;
    maxCapacity: number | null;
    scheduleSummary: string;
    startDate: string;
  }) => void;
  addAvailabilitySlot: (slot: Omit<AvailabilitySlot, 'id' | 'instructorId' | 'isBooked'>) => void;
  removeAvailabilitySlot: (slotId: string) => void;
  enrollInOffering: (offeringId: string, slotId?: string) => void;
  toggleLessonComplete: (enrollmentId: string, lessonId: string) => void;
  submitAssignment: (assignmentId: string) => void;
  addAcademyInstructor: (input: { name: string; email: string; specialty: string }) => void;
  toggleStaffPermission: (staffId: string, key: keyof AcademyStaffMember['permissions']) => void;
  reviewCourse: (courseId: string, decision: Exclude<CourseStatus, 'DRAFT' | 'IN_REVIEW'>, feedback?: string) => void;
  reviewApplication: (appId: string, status: InstructorApplication['status']) => void;
}

const PrototypeContext = createContext<PrototypeContextValue | null>(null);

export function PrototypeProvider({ children }: { children: React.ReactNode }) {
  const [courses, setCourses] = useState<Course[]>(INITIAL_COURSES);
  const [offerings, setOfferings] = useState<CourseOffering[]>(INITIAL_OFFERINGS);
  const [availability, setAvailability] = useState<AvailabilitySlot[]>(INITIAL_AVAILABILITY);
  const [enrollments, setEnrollments] = useState<StudentEnrollment[]>(INITIAL_ENROLLMENTS);
  const [assignments, setAssignments] = useState<AssignmentItem[]>(INITIAL_ASSIGNMENTS);
  const [academyInstructors, setAcademyInstructors] = useState<AcademyInstructor[]>(INITIAL_ACADEMY_INSTRUCTORS);
  const [academyStaff, setAcademyStaff] = useState<AcademyStaffMember[]>(INITIAL_ACADEMY_STAFF);
  const [applications, setApplications] = useState<InstructorApplication[]>(INITIAL_APPLICATIONS);
  const [ledger] = useState<PaymentLedgerItem[]>(INITIAL_LEDGER);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const createCourse: PrototypeContextValue['createCourse'] = ({ title, subtitle, category, level }) => {
    const id = `course-${Date.now()}`;
    const newCourse: Course = {
      id,
      title,
      subtitle,
      category,
      level,
      language: 'English',
      workspaceType: 'INDIVIDUAL',
      workspaceId: 'ws-tariq',
      workspaceName: 'Tariq Rahman Studio',
      leadInstructorId: 'inst-tariq',
      leadInstructorName: 'Tariq Rahman',
      status: 'DRAFT',
      rating: 0,
      modules: [
        {
          id: `mod-${Date.now()}`,
          title: 'Module 1: Core Foundations',
          lessons: [
            { id: `les-${Date.now()}`, title: 'Welcome & Course Roadmap', type: 'VIDEO', durationMinutes: 10, isFreePreview: true },
          ],
        },
      ],
    };
    setCourses((prev) => [newCourse, ...prev]);
    showToast(`Draft course "${title}" created.`);
    return id;
  };

  const addLessonToCourse: PrototypeContextValue['addLessonToCourse'] = (courseId, moduleId, lesson) => {
    setCourses((prev) =>
      prev.map((c) =>
        c.id !== courseId
          ? c
          : {
              ...c,
              modules: c.modules.map((m) =>
                m.id !== moduleId ? m : { ...m, lessons: [...m.lessons, { ...lesson, id: `les-${Date.now()}` }] }
              ),
            }
      )
    );
    showToast(`Added lesson "${lesson.title}".`);
  };

  const submitCourseForReview = (courseId: string) => {
    setCourses((prev) => prev.map((c) => (c.id === courseId ? { ...c, status: 'IN_REVIEW', reviewFeedback: undefined } : c)));
    showToast('Course submitted to Admin Moderation Queue.');
  };

  const createOffering: PrototypeContextValue['createOffering'] = (input) => {
    const newOffering: CourseOffering = {
      id: `off-${Date.now()}`,
      courseId: input.courseId,
      label: input.label,
      format: input.format,
      instructorId: 'inst-tariq',
      instructorName: 'Tariq Rahman',
      priceUsd: input.priceUsd,
      maxCapacity: input.maxCapacity,
      enrolledCount: 0,
      scheduleSummary: input.scheduleSummary,
      startDate: input.startDate,
      status: 'OPEN',
    };
    setOfferings((prev) => [newOffering, ...prev]);
    showToast(`Created offering "${input.label}" (Capacity: ${input.maxCapacity ?? 'Unlimited'}).`);
  };

  const addAvailabilitySlot: PrototypeContextValue['addAvailabilitySlot'] = (slot) => {
    const created: AvailabilitySlot = {
      ...slot,
      id: `slot-${Date.now()}`,
      instructorId: 'inst-tariq',
      isBooked: false,
    };
    setAvailability((prev) => [...prev, created]);
    showToast(`Added 1-on-1 slot: ${slot.dayOfWeek} ${slot.startTime}–${slot.endTime} (${slot.timezone}).`);
  };

  const removeAvailabilitySlot = (slotId: string) => {
    setAvailability((prev) => prev.filter((s) => s.id !== slotId));
    showToast('Removed availability slot.');
  };

  const enrollInOffering = (offeringId: string, slotId?: string) => {
    const target = offerings.find((o) => o.id === offeringId);
    if (!target) return;
    if (enrollments.some((e) => e.offeringId === offeringId && !slotId)) {
      showToast('Already enrolled in this offering (prototype check).');
      return;
    }
    setOfferings((prev) =>
      prev.map((o) => (o.id === offeringId ? { ...o, enrolledCount: o.enrolledCount + 1 } : o))
    );
    if (slotId) {
      setAvailability((prev) => prev.map((s) => (s.id === slotId ? { ...s, isBooked: true } : s)));
    }
    const newEnrollment: StudentEnrollment = {
      id: `enr-${Date.now()}`,
      studentName: 'Amina Chowdhury',
      courseId: target.courseId,
      offeringId: target.id,
      offeringLabel: target.label,
      format: target.format,
      progressPercent: 0,
      attendancePercent: 100,
      completedLessonIds: [],
      nextSession: slotId ? 'Booked 1-on-1 Session Confirmed' : target.scheduleSummary,
      certificateEarned: false,
    };
    setEnrollments((prev) => [newEnrollment, ...prev]);
    showToast(`Mock enrollment confirmed for "${target.label}".`);
  };

  const toggleLessonComplete = (enrollmentId: string, lessonId: string) => {
    setEnrollments((prev) =>
      prev.map((enr) => {
        if (enr.id !== enrollmentId) return enr;
        const course = courses.find((c) => c.id === enr.courseId);
        const totalLessons = course?.modules.reduce((acc, m) => acc + m.lessons.length, 0) ?? 1;
        const exists = enr.completedLessonIds.includes(lessonId);
        const nextIds = exists
          ? enr.completedLessonIds.filter((id) => id !== lessonId)
          : [...enr.completedLessonIds, lessonId];
        const progressPercent = Math.min(100, Math.round((nextIds.length / Math.max(1, totalLessons)) * 100));
        return {
          ...enr,
          completedLessonIds: nextIds,
          progressPercent,
          certificateEarned: progressPercent === 100,
        };
      })
    );
  };

  const submitAssignment = (assignmentId: string) => {
    setAssignments((prev) =>
      prev.map((a) => (a.id === assignmentId ? { ...a, status: 'SUBMITTED' } : a))
    );
    showToast('Assignment submitted (prototype mock).');
  };

  const addAcademyInstructor: PrototypeContextValue['addAcademyInstructor'] = ({ name, email, specialty }) => {
    const newInst: AcademyInstructor = {
      id: `inst-${Date.now()}`,
      name,
      email,
      specialty,
      status: 'INVITED',
      assignedCoursesCount: 0,
    };
    setAcademyInstructors((prev) => [newInst, ...prev]);
    showToast(`Invited "${name}" to Apex Tech Academy.`);
  };

  const toggleStaffPermission: PrototypeContextValue['toggleStaffPermission'] = (staffId, key) => {
    setAcademyStaff((prev) =>
      prev.map((s) =>
        s.id !== staffId ? s : { ...s, permissions: { ...s.permissions, [key]: !s.permissions[key] } }
      )
    );
    showToast('Updated staff permission bundle.');
  };

  const reviewCourse: PrototypeContextValue['reviewCourse'] = (courseId, decision, feedback) => {
    setCourses((prev) =>
      prev.map((c) => (c.id === courseId ? { ...c, status: decision, reviewFeedback: feedback } : c))
    );
    showToast(`Course moderation decision saved: ${decision}.`);
  };

  const reviewApplication: PrototypeContextValue['reviewApplication'] = (appId, status) => {
    setApplications((prev) => prev.map((a) => (a.id === appId ? { ...a, status } : a)));
    showToast(`Application marked as ${status}.`);
  };

  return (
    <PrototypeContext.Provider
      value={{
        courses,
        offerings,
        availability,
        enrollments,
        assignments,
        academyInstructors,
        academyStaff,
        applications,
        ledger,
        toastMessage,
        showToast,
        createCourse,
        addLessonToCourse,
        submitCourseForReview,
        createOffering,
        addAvailabilitySlot,
        removeAvailabilitySlot,
        enrollInOffering,
        toggleLessonComplete,
        submitAssignment,
        addAcademyInstructor,
        toggleStaffPermission,
        reviewCourse,
        reviewApplication,
      }}
    >
      {children}
    </PrototypeContext.Provider>
  );
}

export function usePrototype() {
  const ctx = useContext(PrototypeContext);
  if (!ctx) throw new Error('usePrototype must be used within PrototypeProvider');
  return ctx;
}
