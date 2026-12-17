import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { usePrototype } from '../context/PrototypeContext';
import {
  WfBadge,
  WfButton,
  WfCard,
  WfPageHeader,
  WfPlaceholder,
  WfStatCard,
  formatDeliveryLabel,
} from '../components/WireframeUI';

export function StudentDashboardPage() {
  const { enrollments, assignments } = usePrototype();
  const pendingAssignments = assignments.filter((a) => a.status === 'PENDING');

  return (
    <div className="space-y-6">
      <WfPageHeader
        eyebrow="Student Portal · Amina Chowdhury"
        title="Student Dashboard"
        description="Track active enrollments, join upcoming live classes, and resume recorded lessons."
        actions={
          <Link to="/discover">
            <WfButton variant="secondary">Browse More Courses</WfButton>
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <WfStatCard label="Active Enrollments" value={String(enrollments.length)} hint="Live, Cohort & Self-Paced" />
        <WfStatCard label="Pending Assignments" value={String(pendingAssignments.length)} hint="Next due: Dec 22" />
        <WfStatCard
          label="Certificates Earned"
          value={String(enrollments.filter((e) => e.certificateEarned).length)}
          hint="Verifiable public links"
        />
      </div>

      <WfCard>
        <h2 className="text-base font-bold">Continue Learning</h2>
        <div className="mt-3 space-y-3">
          {enrollments.map((enr) => (
            <div key={enr.id} className="flex flex-col justify-between gap-3 rounded border border-stone-300 p-3 sm:flex-row sm:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <WfBadge>{formatDeliveryLabel(enr.format)}</WfBadge>
                  <span className="text-xs text-stone-500">{enr.nextSession}</span>
                </div>
                <p className="mt-1 text-sm font-bold">{enr.offeringLabel}</p>
                <div className="mt-2 h-2 w-48 rounded bg-stone-200">
                  <div className="h-2 rounded bg-stone-900" style={{ width: `${enr.progressPercent}%` }} />
                </div>
              </div>
              <Link to={`/student/learn/${enr.courseId}`}>
                <WfButton>Open Course →</WfButton>
              </Link>
            </div>
          ))}
        </div>
      </WfCard>
    </div>
  );
}

export function EnrolledCoursesPage() {
  const { enrollments, courses } = usePrototype();

  return (
    <div>
      <WfPageHeader
        eyebrow="Student Portal"
        title="My Enrolled Courses"
        description="All offerings you are currently enrolled in across instructors and academies."
      />
      <div className="grid gap-4 md:grid-cols-2">
        {enrollments.map((enr) => {
          const course = courses.find((c) => c.id === enr.courseId);
          return (
            <WfCard key={enr.id}>
              <div className="flex items-center justify-between">
                <WfBadge>{formatDeliveryLabel(enr.format)}</WfBadge>
                <span className="text-xs font-semibold">{enr.progressPercent}% Complete</span>
              </div>
              <h2 className="mt-2 text-base font-bold">{course?.title ?? enr.offeringLabel}</h2>
              <p className="text-xs text-stone-600">{enr.offeringLabel}</p>
              <p className="mt-2 text-xs text-stone-500">Next: {enr.nextSession}</p>
              <div className="mt-4 flex gap-2">
                <Link to={`/student/learn/${enr.courseId}`}>
                  <WfButton>Enter Classroom</WfButton>
                </Link>
                <Link to="/student/schedule">
                  <WfButton variant="secondary">Schedule</WfButton>
                </Link>
              </div>
            </WfCard>
          );
        })}
      </div>
    </div>
  );
}

export function CourseLearningPage() {
  const { courseId } = useParams();
  const { courses, enrollments, toggleLessonComplete, showToast } = usePrototype();
  const course = courses.find((c) => c.id === courseId) ?? courses[0];
  const enrollment = enrollments.find((e) => e.courseId === course.id) ?? enrollments[0];
  const allLessons = course.modules.flatMap((m) => m.lessons);
  const [activeLessonId, setActiveLessonId] = useState(allLessons[0]?.id ?? '');
  const activeLesson = allLessons.find((l) => l.id === activeLessonId) ?? allLessons[0];
  const isCompleted = enrollment.completedLessonIds.includes(activeLesson?.id ?? '');

  return (
    <div className="space-y-6">
      <WfPageHeader
        eyebrow={`Learning Workspace · ${enrollment.offeringLabel}`}
        title={course.title}
        description={`Progress: ${enrollment.progressPercent}% · Attendance: ${enrollment.attendancePercent}%`}
        actions={
          <WfButton variant="secondary" onClick={() => showToast('Live classroom lobby opened (external meeting link adapter).')}>
            Join Next Live Class
          </WfButton>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <WfCard>
            <WfPlaceholder
              label={`Protected Media Player (Signed URL): ${activeLesson?.title ?? 'Lesson'}`}
              heightClass="h-64"
            />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <WfBadge variant="outline">{activeLesson?.type}</WfBadge>
                <h2 className="mt-1 text-lg font-bold">{activeLesson?.title}</h2>
              </div>
              {activeLesson && (
                <WfButton
                  variant={isCompleted ? 'secondary' : 'primary'}
                  onClick={() => toggleLessonComplete(enrollment.id, activeLesson.id)}
                >
                  {isCompleted ? '✓ Completed (Undo)' : 'Mark Lesson Complete'}
                </WfButton>
              )}
            </div>
            <div className="mt-4 border-t border-stone-200 pt-3 text-xs text-stone-600">
              <p className="font-semibold text-stone-800">Lesson Resources &amp; Q&amp;A Placeholder</p>
              <p className="mt-1">Downloadable slides PDF · Practice Worksheet · Instructor Q&amp;A Thread</p>
            </div>
          </WfCard>
        </div>

        <WfCard>
          <h3 className="text-sm font-bold">Course Modules</h3>
          <div className="mt-3 space-y-3">
            {course.modules.map((mod) => (
              <div key={mod.id}>
                <p className="text-xs font-semibold uppercase text-stone-500">{mod.title}</p>
                <ul className="mt-1.5 space-y-1">
                  {mod.lessons.map((les) => {
                    const done = enrollment.completedLessonIds.includes(les.id);
                    const active = activeLesson?.id === les.id;
                    return (
                      <li key={les.id}>
                        <button
                          type="button"
                          onClick={() => setActiveLessonId(les.id)}
                          className={`flex w-full items-center justify-between rounded border px-2.5 py-2 text-left text-xs ${
                            active ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-200 hover:bg-stone-100'
                          }`}
                        >
                          <span>
                            {done ? '☑' : '☐'} {les.title}
                          </span>
                          <span>{les.durationMinutes}m</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </WfCard>
      </div>
    </div>
  );
}

export function StudentSchedulePage() {
  const { enrollments, showToast } = usePrototype();
  return (
    <div>
      <WfPageHeader
        eyebrow="Student Portal"
        title="Class Schedule (Timezone: UTC+6)"
        description="Upcoming live cohort classes, group clinics, and booked 1-on-1 sessions."
      />
      <div className="space-y-3">
        {enrollments.map((enr) => (
          <WfCard key={enr.id} className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <WfBadge>{formatDeliveryLabel(enr.format)}</WfBadge>
              <h2 className="mt-1 text-base font-bold">{enr.offeringLabel}</h2>
              <p className="text-xs text-stone-600">{enr.nextSession}</p>
            </div>
            <div className="flex gap-2">
              <WfButton onClick={() => showToast('Opening Live Session Lobby (mock).')}>Join Session</WfButton>
              {enr.format === 'ONE_TO_ONE' && (
                <WfButton variant="secondary" onClick={() => showToast('Reschedule policy check: >= 24h notice valid.')}>
                  Reschedule
                </WfButton>
              )}
            </div>
          </WfCard>
        ))}
      </div>
    </div>
  );
}

export function StudentAssignmentsPage() {
  const { assignments, submitAssignment } = usePrototype();
  return (
    <div>
      <WfPageHeader
        eyebrow="Student Portal"
        title="Assignments & Assessments"
        description="Submit coursework and review instructor feedback."
      />
      <div className="space-y-3">
        {assignments.map((asg) => (
          <WfCard key={asg.id} className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <WfBadge variant={asg.status === 'GRADED' ? 'solid' : 'default'}>{asg.status}</WfBadge>
                <span className="text-xs text-stone-500">Due: {asg.dueDate}</span>
              </div>
              <h2 className="mt-1 text-base font-bold">{asg.title}</h2>
              <p className="text-xs text-stone-600">{asg.courseTitle}</p>
              {asg.feedback && (
                <p className="mt-1 text-xs text-stone-700">
                  <strong>Score {asg.score}:</strong> {asg.feedback}
                </p>
              )}
            </div>
            <div>
              {asg.status === 'PENDING' ? (
                <WfButton onClick={() => submitAssignment(asg.id)}>Submit Work (Mock)</WfButton>
              ) : (
                <WfBadge variant="outline">{asg.score ?? 'Awaiting Grade'}</WfBadge>
              )}
            </div>
          </WfCard>
        ))}
      </div>
    </div>
  );
}

export function StudentProgressPage() {
  const { enrollments, showToast } = usePrototype();
  return (
    <div>
      <WfPageHeader
        eyebrow="Student Portal"
        title="Learning Progress & Certificates"
        description="Track completion criteria and verify earned Qudraty LMS certificates."
      />
      <div className="grid gap-4 md:grid-cols-2">
        {enrollments.map((enr) => (
          <WfCard key={enr.id}>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">{enr.offeringLabel}</h2>
              <WfBadge variant={enr.certificateEarned ? 'solid' : 'outline'}>
                {enr.certificateEarned ? 'Certificate Earned' : 'In Progress'}
              </WfBadge>
            </div>
            <p className="mt-2 text-xs text-stone-600">
              Lessons: <strong>{enr.progressPercent}%</strong> · Live Attendance: <strong>{enr.attendancePercent}%</strong>
            </p>
            <div className="mt-2 h-2.5 w-full rounded bg-stone-200">
              <div className="h-2.5 rounded bg-stone-900" style={{ width: `${enr.progressPercent}%` }} />
            </div>
            <div className="mt-4">
              <WfButton
                variant={enr.certificateEarned ? 'primary' : 'secondary'}
                disabled={!enr.certificateEarned}
                onClick={() => showToast('Certificate Verified: QDR-2026-88412')}
              >
                {enr.certificateEarned ? 'Download & Verify Certificate' : 'Complete 100% to Unlock'}
              </WfButton>
            </div>
          </WfCard>
        ))}
      </div>
    </div>
  );
}
