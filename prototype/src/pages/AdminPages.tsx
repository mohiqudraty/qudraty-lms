import { useState } from 'react';
import { Link } from 'react-router-dom';
import { usePrototype } from '../context/PrototypeContext';
import { WfBadge, WfButton, WfCard, WfPageHeader, WfStatCard } from '../components/WireframeUI';

export function AdminDashboardPage() {
  const { courses, applications, ledger } = usePrototype();
  const pendingCourses = courses.filter((c) => c.status === 'IN_REVIEW').length;
  const pendingApps = applications.filter((a) => a.status === 'PENDING').length;
  const totalGmv = ledger.reduce((sum, item) => sum + item.grossUsd, 0);

  return (
    <div className="space-y-6">
      <WfPageHeader
        eyebrow="Platform Administration Console"
        title="Platform Dashboard"
        description="Governance overview across Course Moderation, Instructor/Academy Reviews, Support, and Finance."
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <WfStatCard label="Pending Course Reviews" value={String(pendingCourses)} hint="Moderation queue" />
        <WfStatCard label="Pending Applications" value={String(pendingApps)} hint="Instructors & Academies" />
        <WfStatCard label="Mock Ledger GMV" value={`$${totalGmv.toFixed(2)}`} hint="15% sample commission" />
        <WfStatCard label="Published Courses" value={String(courses.filter((c) => c.status === 'PUBLISHED').length)} hint="Live on marketplace" />
      </div>
      <WfCard>
        <h2 className="text-base font-bold">Admin Action Queues</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link to="/admin/moderation">
            <WfButton>Scenario 8: Review Submitted Courses ({pendingCourses})</WfButton>
          </Link>
          <Link to="/admin/instructors">
            <WfButton variant="secondary">Review Instructor/Academy Applications ({pendingApps})</WfButton>
          </Link>
          <Link to="/admin/payments">
            <WfButton variant="secondary">Inspect Commission &amp; Payout Ledger</WfButton>
          </Link>
        </div>
      </WfCard>
    </div>
  );
}

export function AdminInstructorReviewPage() {
  const { applications, reviewApplication } = usePrototype();

  return (
    <div>
      <WfPageHeader
        eyebrow="Admin Portal · Course Moderator"
        title="Instructor & Academy Verification Queue"
        description="Approve, request changes, or reject workspace onboarding applications."
      />
      <div className="space-y-3">
        {applications.map((app) => (
          <WfCard key={app.id} className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <WfBadge variant={app.status === 'APPROVED' ? 'solid' : 'default'}>{app.status}</WfBadge>
                <WfBadge variant="outline">{app.type}</WfBadge>
              </div>
              <h2 className="mt-1 text-base font-bold">{app.applicantName}</h2>
              <p className="text-xs text-stone-600">
                Specialty: {app.specialty} · Submitted: {app.submittedAt}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <WfButton onClick={() => reviewApplication(app.id, 'APPROVED')}>Approve</WfButton>
              <WfButton variant="secondary" onClick={() => reviewApplication(app.id, 'CHANGES_REQUESTED')}>
                Request Changes
              </WfButton>
              <WfButton variant="secondary" onClick={() => reviewApplication(app.id, 'REJECTED')}>
                Reject
              </WfButton>
            </div>
          </WfCard>
        ))}
      </div>
    </div>
  );
}

export function AdminCourseModerationPage() {
  const { courses, reviewCourse } = usePrototype();
  const [feedbackMap, setFeedbackMap] = useState<Record<string, string>>({});

  return (
    <div>
      <WfPageHeader
        eyebrow="Admin Portal · Scenario 8"
        title="Course Moderation Queue"
        description="Inspect submitted courses, approve to publish immediately on the marketplace, or request curriculum revisions."
      />
      <div className="space-y-4">
        {courses.map((course) => (
          <WfCard key={course.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <WfBadge variant={course.status === 'PUBLISHED' ? 'solid' : 'default'}>{course.status}</WfBadge>
                  <WfBadge variant="outline">{course.workspaceName}</WfBadge>
                  <span className="text-xs text-stone-500">Lead: {course.leadInstructorName}</span>
                </div>
                <h2 className="mt-1 text-base font-bold">{course.title}</h2>
                <p className="text-xs text-stone-600">{course.subtitle}</p>
                <p className="mt-1 text-xs text-stone-500">
                  Modules: {course.modules.length} · Lessons: {course.modules.reduce((acc, m) => acc + m.lessons.length, 0)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <WfButton onClick={() => reviewCourse(course.id, 'PUBLISHED')}>Approve &amp; Publish</WfButton>
                <WfButton
                  variant="secondary"
                  onClick={() =>
                    reviewCourse(
                      course.id,
                      'CHANGES_REQUESTED',
                      feedbackMap[course.id] || 'Please add sample quiz and clearer learning outcomes.'
                    )
                  }
                >
                  Request Changes
                </WfButton>
                <WfButton
                  variant="secondary"
                  onClick={() => reviewCourse(course.id, 'REJECTED', feedbackMap[course.id] || 'Does not meet quality guidelines.')}
                >
                  Reject
                </WfButton>
              </div>
            </div>
            <div className="mt-3">
              <input
                value={feedbackMap[course.id] ?? ''}
                onChange={(e) => setFeedbackMap((prev) => ({ ...prev, [course.id]: e.target.value }))}
                placeholder="Optional moderator note (shown to instructor if changes requested)..."
                className="w-full rounded border border-stone-300 px-3 py-1.5 text-xs"
              />
            </div>
          </WfCard>
        ))}
      </div>
    </div>
  );
}

export function AdminPaymentsPage() {
  const { ledger, showToast } = usePrototype();
  return (
    <div>
      <WfPageHeader
        eyebrow="Admin Portal · Finance Administrator"
        title="Payment, Commission & Payout Overview"
        description="Read-only mock ledger illustrating gross sales, configurable commission split, escrow holding, and payouts."
      />
      <WfCard>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-stone-300 text-xs uppercase text-stone-500">
                <th className="py-2 pr-3">Tx ID</th>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Offering</th>
                <th className="py-2 pr-3">Workspace</th>
                <th className="py-2 pr-3">Gross</th>
                <th className="py-2 pr-3">Commission (15%)</th>
                <th className="py-2 pr-3">Net Workspace</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {ledger.map((row) => (
                <tr key={row.id} className="border-b border-stone-200">
                  <td className="py-2.5 pr-3 font-mono text-xs">{row.id}</td>
                  <td className="py-2.5 pr-3 text-xs">{row.date}</td>
                  <td className="py-2.5 pr-3">{row.offeringLabel}</td>
                  <td className="py-2.5 pr-3 text-xs">{row.workspaceName}</td>
                  <td className="py-2.5 pr-3 font-medium">${row.grossUsd.toFixed(2)}</td>
                  <td className="py-2.5 pr-3">${row.commissionUsd.toFixed(2)}</td>
                  <td className="py-2.5 pr-3 font-semibold">${row.netWorkspaceUsd.toFixed(2)}</td>
                  <td className="py-2.5">
                    <WfBadge variant={row.status === 'AVAILABLE' ? 'solid' : 'outline'}>{row.status}</WfBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex justify-end">
          <WfButton onClick={() => showToast('Mock payout batch approved (no real payment processing in Phase 03).')}>
            Approve Available Payouts (Mock)
          </WfButton>
        </div>
      </WfCard>
    </div>
  );
}
