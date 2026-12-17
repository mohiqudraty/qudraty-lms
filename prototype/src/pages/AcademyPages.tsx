import { useState } from 'react';
import { Link } from 'react-router-dom';
import { usePrototype } from '../context/PrototypeContext';
import { WfBadge, WfButton, WfCard, WfPageHeader, WfPlaceholder, WfStatCard } from '../components/WireframeUI';

export function AcademyDashboardPage() {
  const { academyInstructors, academyStaff, courses } = usePrototype();
  const academyCourses = courses.filter((c) => c.workspaceId === 'ws-apex-academy');

  return (
    <div className="space-y-6">
      <WfPageHeader
        eyebrow="Academy Workspace · Apex Tech Academy (Owner: Farhana Islam)"
        title="Academy Dashboard"
        description="Manage multiple instructors, staff permission bundles, shared courses, and academy revenue."
        actions={
          <Link to="/academy/instructors">
            <WfButton>+ Add Instructor</WfButton>
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <WfStatCard label="Instructors" value={String(academyInstructors.length)} hint="Active & Invited" />
        <WfStatCard label="Team & Staff" value={String(academyStaff.length)} hint="Scoped permission bundles" />
        <WfStatCard label="Academy Courses" value={String(academyCourses.length)} hint="Multi-instructor catalog" />
        <WfStatCard label="Monthly GMV (Mock)" value="$4,380" hint="73% average batch fill rate" />
      </div>

      <WfPlaceholder label="Academy Enrollment & Batch Fill-Rate Chart Placeholder" heightClass="h-44" />
    </div>
  );
}

export function AcademyTeamPage() {
  const { academyStaff, toggleStaffPermission } = usePrototype();

  return (
    <div>
      <WfPageHeader
        eyebrow="Academy Portal"
        title="Team & Permission Bundles"
        description="Configure granular workspace permissions for Academy Staff without exposing payout controls."
      />
      <div className="space-y-4">
        {academyStaff.map((member) => (
          <WfCard key={member.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold">{member.name}</h2>
                <p className="text-xs text-stone-600">{member.email}</p>
              </div>
              <WfBadge variant={member.role === 'ACADEMY_OWNER' ? 'solid' : 'default'}>{member.role}</WfBadge>
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              {(
                [
                  ['manageSchedules', 'Manage Schedules'],
                  ['manageRosters', 'Manage Rosters'],
                  ['manageCourses', 'Manage Courses'],
                  ['postAnnouncements', 'Post Announcements'],
                  ['viewAnalytics', 'View Analytics'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center gap-1.5 rounded border border-stone-300 px-2.5 py-1 text-xs">
                  <input
                    type="checkbox"
                    disabled={member.role === 'ACADEMY_OWNER'}
                    checked={member.permissions[key]}
                    onChange={() => toggleStaffPermission(member.id, key)}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </WfCard>
        ))}
      </div>
    </div>
  );
}

export function AcademyInstructorsPage() {
  const { academyInstructors, addAcademyInstructor } = usePrototype();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [specialty, setSpecialty] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    addAcademyInstructor({
      name: name.trim(),
      email: email.trim(),
      specialty: specialty.trim() || 'General Instructor',
    });
    setName('');
    setEmail('');
    setSpecialty('');
  };

  return (
    <div className="space-y-6">
      <WfPageHeader
        eyebrow="Academy Portal · Scenario 7"
        title="Instructor Management"
        description="Invite instructors to your Academy Workspace and assign them to courses and live batches."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <WfCard>
          <h2 className="text-base font-bold">Add / Invite Instructor</h2>
          <form onSubmit={handleSubmit} className="mt-3 space-y-3">
            <div>
              <label className="block text-xs font-semibold">Instructor Name *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Mahfuzur Rahman"
                className="mt-1 w-full rounded border border-stone-400 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold">Email Address *</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="mahfuz@apextech.edu"
                className="mt-1 w-full rounded border border-stone-400 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold">Specialty</label>
              <input
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                placeholder="e.g. System Design & DevOps"
                className="mt-1 w-full rounded border border-stone-400 px-3 py-1.5 text-sm"
              />
            </div>
            <WfButton type="submit" className="w-full">
              + Send Instructor Invite
            </WfButton>
          </form>
        </WfCard>

        <div className="space-y-3 lg:col-span-2">
          {academyInstructors.map((inst) => (
            <WfCard key={inst.id} className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold">{inst.name}</h3>
                  <WfBadge variant={inst.status === 'ACTIVE' ? 'solid' : 'outline'}>{inst.status}</WfBadge>
                </div>
                <p className="text-xs text-stone-600">
                  {inst.email} · {inst.specialty}
                </p>
              </div>
              <span className="text-xs font-medium text-stone-700">{inst.assignedCoursesCount} Assigned Courses</span>
            </WfCard>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AcademyCoursesPage() {
  const { courses, offerings } = usePrototype();
  const academyCourses = courses.filter((c) => c.workspaceId === 'ws-apex-academy');

  return (
    <div>
      <WfPageHeader
        eyebrow="Academy Portal"
        title="Academy Courses"
        description="Shared academy curriculum assigned across instructors and batches."
      />
      <div className="space-y-3">
        {academyCourses.map((c) => (
          <WfCard key={c.id} className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <WfBadge variant="solid">{c.status}</WfBadge>
              <h2 className="mt-1 text-base font-bold">{c.title}</h2>
              <p className="text-xs text-stone-600">
                Lead Instructor: {c.leadInstructorName} · {offerings.filter((o) => o.courseId === c.id).length} Offering(s)
              </p>
            </div>
            <Link to={`/courses/${c.id}`}>
              <WfButton variant="secondary">Preview Public Page</WfButton>
            </Link>
          </WfCard>
        ))}
      </div>
    </div>
  );
}

export function AcademyReportsPage() {
  return (
    <div className="space-y-6">
      <WfPageHeader
        eyebrow="Academy Portal"
        title="Academy Performance Reports"
        description="Cross-instructor fill rates, attendance, and revenue breakdown."
      />
      <div className="grid gap-4 md:grid-cols-2">
        <WfCard>
          <h2 className="text-sm font-bold">Batch Fill-Rate by Delivery Format</h2>
          <div className="mt-3 space-y-2 text-xs">
            <p>Cohort (Max 30): <strong>22 / 30 (73%)</strong></p>
            <p>Small Group (Max 8): <strong>7 / 8 (88%)</strong></p>
            <p>Hybrid (Max 20): <strong>15 / 20 (75%)</strong></p>
          </div>
        </WfCard>
        <WfPlaceholder label="Revenue by Instructor Bar Chart Wireframe" heightClass="h-40" />
      </div>
    </div>
  );
}
