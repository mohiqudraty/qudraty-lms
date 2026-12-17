import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { usePrototype } from '../context/PrototypeContext';
import {
  WfBadge,
  WfButton,
  WfCard,
  WfPageHeader,
  WfStatCard,
  formatDeliveryLabel,
} from '../components/WireframeUI';
import type { AvailabilitySlot, Course, DeliveryFormat, Lesson } from '../types/prototype';

export function InstructorDashboardPage() {
  const { courses, offerings, availability } = usePrototype();
  const myCourses = courses.filter((c) => c.workspaceId === 'ws-tariq');
  const myOfferings = offerings.filter((o) => o.instructorId === 'inst-tariq');

  return (
    <div className="space-y-6">
      <WfPageHeader
        eyebrow="Individual Workspace · Tariq Rahman Studio"
        title="Instructor Dashboard"
        description="Author reusable courses, launch multi-capacity offerings, configure 1-on-1 availability, and track revenue."
        actions={
          <Link to="/instructor/courses/new">
            <WfButton>+ Create New Course</WfButton>
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <WfStatCard label="My Courses" value={String(myCourses.length)} hint="Draft, In Review & Published" />
        <WfStatCard label="Active Offerings" value={String(myOfferings.length)} hint="8-seat, 50-seat, 1-on-1, Self-Paced" />
        <WfStatCard label="Open 1-on-1 Slots" value={String(availability.filter((s) => !s.isBooked).length)} hint="UTC+6 availability" />
        <WfStatCard label="Net Earnings (Mock)" value="$1,840" hint="$320 Pending Escrow · $1,520 Available" />
      </div>

      <WfCard>
        <h2 className="text-base font-bold">Quick Actions</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link to="/instructor/courses/new">
            <WfButton>Scenario 3: Create Course</WfButton>
          </Link>
          <Link to="/instructor/courses/course-english-speaking/offerings">
            <WfButton variant="secondary">Scenarios 4 &amp; 5: Create 8-Seat / 50-Seat Offering</WfButton>
          </Link>
          <Link to="/instructor/scheduling">
            <WfButton variant="secondary">Scenario 6: Configure 1-on-1 Availability</WfButton>
          </Link>
        </div>
      </WfCard>
    </div>
  );
}

export function InstructorCourseListPage() {
  const { courses, offerings, submitCourseForReview } = usePrototype();
  const myCourses = courses.filter((c) => c.workspaceId === 'ws-tariq');

  return (
    <div>
      <WfPageHeader
        eyebrow="Instructor Portal"
        title="Course List"
        description="Manage course curricula, launch multiple offerings per course, and submit drafts for moderation."
        actions={
          <Link to="/instructor/courses/new">
            <WfButton>+ Create Course</WfButton>
          </Link>
        }
      />

      <div className="space-y-3">
        {myCourses.map((course) => {
          const count = offerings.filter((o) => o.courseId === course.id).length;
          return (
            <WfCard key={course.id} className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <WfBadge variant={course.status === 'PUBLISHED' ? 'solid' : 'default'}>{course.status}</WfBadge>
                  <WfBadge variant="outline">{course.category}</WfBadge>
                  <span className="text-xs text-stone-500">{count} Offerings</span>
                </div>
                <h2 className="mt-1 text-base font-bold">{course.title}</h2>
                <p className="text-xs text-stone-600">{course.subtitle}</p>
                {course.reviewFeedback && (
                  <p className="mt-1 text-xs font-medium text-stone-800">Moderator note: {course.reviewFeedback}</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to={`/instructor/courses/${course.id}/curriculum`}>
                  <WfButton variant="secondary">Curriculum</WfButton>
                </Link>
                <Link to={`/instructor/courses/${course.id}/offerings`}>
                  <WfButton variant="secondary">Offerings &amp; Capacity</WfButton>
                </Link>
                {(course.status === 'DRAFT' || course.status === 'CHANGES_REQUESTED') && (
                  <WfButton onClick={() => submitCourseForReview(course.id)}>Submit for Review</WfButton>
                )}
              </div>
            </WfCard>
          );
        })}
      </div>
    </div>
  );
}

export function CreateCoursePage() {
  const navigate = useNavigate();
  const { createCourse } = usePrototype();
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [category, setCategory] = useState('Language & Communication');
  const [level, setLevel] = useState<Course['level']>('Intermediate');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const newId = createCourse({
      title: title.trim(),
      subtitle: subtitle.trim() || 'Structured course designed for multi-format delivery.',
      category,
      level,
    });
    navigate(`/instructor/courses/${newId}/curriculum`);
  };

  return (
    <div className="max-w-2xl">
      <WfPageHeader
        eyebrow="Instructor Portal · Scenario 3"
        title="Create New Course"
        description="Define the reusable Course blueprint first. Afterward, build its curriculum and launch one or more Offerings."
      />

      <WfCard>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold">Course Title *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Business Communication Mastery"
              className="mt-1 w-full rounded border border-stone-400 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold">Course Subtitle / Value Proposition</label>
            <textarea
              rows={2}
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Describe key outcomes learners will achieve..."
              className="mt-1 w-full rounded border border-stone-400 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded border border-stone-400 bg-white px-3 py-2 text-sm"
              >
                <option>Language &amp; Communication</option>
                <option>Software Engineering</option>
                <option>Test Preparation</option>
                <option>Business &amp; Leadership</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold">Difficulty Level</label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as Course['level'])}
                className="mt-1 w-full rounded border border-stone-400 bg-white px-3 py-2 text-sm"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
          </div>
          <div className="flex gap-2 pt-2">
            <WfButton type="submit">Create Draft &amp; Open Curriculum Builder →</WfButton>
            <Link to="/instructor/courses">
              <WfButton variant="secondary">Cancel</WfButton>
            </Link>
          </div>
        </form>
      </WfCard>
    </div>
  );
}

export function CurriculumBuilderPage() {
  const { courseId } = useParams();
  const { courses, addLessonToCourse, submitCourseForReview } = usePrototype();
  const course = courses.find((c) => c.id === courseId) ?? courses[0];
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonType, setLessonType] = useState<Lesson['type']>('VIDEO');
  const [duration, setDuration] = useState(15);

  const handleAddLesson = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lessonTitle.trim() || !course.modules[0]) return;
    addLessonToCourse(course.id, course.modules[0].id, {
      title: lessonTitle.trim(),
      type: lessonType,
      durationMinutes: Number(duration) || 10,
    });
    setLessonTitle('');
  };

  return (
    <div className="space-y-6">
      <WfPageHeader
        eyebrow={`Curriculum Builder · Status: ${course.status}`}
        title={course.title}
        description="Build reusable modules, lessons, and assessments before launching offerings."
        actions={
          <>
            <Link to={`/instructor/courses/${course.id}/offerings`}>
              <WfButton variant="secondary">Configure Offerings →</WfButton>
            </Link>
            {course.status !== 'PUBLISHED' && course.status !== 'IN_REVIEW' && (
              <WfButton onClick={() => submitCourseForReview(course.id)}>Submit for Moderation</WfButton>
            )}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {course.modules.map((mod) => (
            <WfCard key={mod.id}>
              <h2 className="text-base font-bold">{mod.title}</h2>
              <ul className="mt-3 space-y-2">
                {mod.lessons.map((les) => (
                  <li key={les.id} className="flex items-center justify-between rounded border border-stone-300 px-3 py-2 text-sm">
                    <span>
                      <WfBadge variant="outline">{les.type}</WfBadge> <span className="ml-2">{les.title}</span>
                    </span>
                    <span className="text-xs text-stone-500">{les.durationMinutes} min</span>
                  </li>
                ))}
              </ul>
            </WfCard>
          ))}
        </div>

        <WfCard>
          <h3 className="text-sm font-bold">Add Lesson to Module 1</h3>
          <form onSubmit={handleAddLesson} className="mt-3 space-y-3">
            <div>
              <label className="block text-xs font-semibold">Lesson Title</label>
              <input
                required
                value={lessonTitle}
                onChange={(e) => setLessonTitle(e.target.value)}
                placeholder="e.g. Live Pronunciation Drill"
                className="mt-1 w-full rounded border border-stone-400 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold">Content Type</label>
              <select
                value={lessonType}
                onChange={(e) => setLessonType(e.target.value as Lesson['type'])}
                className="mt-1 w-full rounded border border-stone-400 bg-white px-3 py-1.5 text-sm"
              >
                <option value="VIDEO">Recorded Video</option>
                <option value="TEXT">Reading / Guide</option>
                <option value="QUIZ">Quiz</option>
                <option value="ASSIGNMENT">Assignment</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold">Duration (Minutes)</label>
              <input
                type="number"
                min={1}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="mt-1 w-full rounded border border-stone-400 px-3 py-1.5 text-sm"
              />
            </div>
            <WfButton type="submit" className="w-full">
              + Add Lesson
            </WfButton>
          </form>
        </WfCard>
      </div>
    </div>
  );
}

export function OfferingCreationPage() {
  const { courseId } = useParams();
  const { courses, offerings, createOffering } = usePrototype();
  const course = courses.find((c) => c.id === courseId) ?? courses[0];
  const courseOfferings = offerings.filter((o) => o.courseId === course.id);

  const [label, setLabel] = useState('Evening Small Group Batch (Max 8)');
  const [format, setFormat] = useState<DeliveryFormat>('SMALL_GROUP');
  const [maxCapacity, setMaxCapacity] = useState<string>('8');
  const [priceUsd, setPriceUsd] = useState<number>(120);
  const [scheduleSummary, setScheduleSummary] = useState('Mon & Wed · 19:00 UTC+6 (8 Weeks)');
  const [startDate, setStartDate] = useState('2027-02-01');

  const applyPreset = (preset: 'small8' | 'large50' | 'oneToOne' | 'selfPaced') => {
    if (preset === 'small8') {
      setLabel('Small Group Batch (Max 8)');
      setFormat('SMALL_GROUP');
      setMaxCapacity('8');
      setPriceUsd(120);
      setScheduleSummary('Tue & Thu · 20:00 UTC+6 (8 Weeks)');
    } else if (preset === 'large50') {
      setLabel('Large Group Live Batch (Max 50)');
      setFormat('LARGE_GROUP');
      setMaxCapacity('50');
      setPriceUsd(49);
      setScheduleSummary('Sat · 16:00 UTC+6 (8 Weeks)');
    } else if (preset === 'oneToOne') {
      setLabel('Private 1-on-1 Coaching');
      setFormat('ONE_TO_ONE');
      setMaxCapacity('1');
      setPriceUsd(35);
      setScheduleSummary('Booked from instructor availability');
    } else {
      setLabel('Self-Paced Recorded Track');
      setFormat('SELF_PACED');
      setMaxCapacity('');
      setPriceUsd(29);
      setScheduleSummary('On-demand recorded lessons');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createOffering({
      courseId: course.id,
      label: label.trim(),
      format,
      priceUsd: Number(priceUsd),
      maxCapacity: format === 'SELF_PACED' && !maxCapacity ? null : Math.max(1, Number(maxCapacity) || 1),
      scheduleSummary,
      startDate,
    });
  };

  return (
    <div className="space-y-6">
      <WfPageHeader
        eyebrow="Instructor Portal · Scenarios 4 & 5"
        title={`Offerings & Capacity — ${course.title}`}
        description="Launch multiple offerings of the same course with fully configurable learner capacities (e.g., 8 seats, 50 seats, 1 seat, or unlimited)."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <WfCard>
          <h2 className="text-base font-bold">Create New Offering</h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <WfButton variant="secondary" onClick={() => applyPreset('small8')}>
              Preset: 8-Person Group
            </WfButton>
            <WfButton variant="secondary" onClick={() => applyPreset('large50')}>
              Preset: 50-Person Group
            </WfButton>
            <WfButton variant="secondary" onClick={() => applyPreset('oneToOne')}>
              Preset: 1-on-1
            </WfButton>
            <WfButton variant="secondary" onClick={() => applyPreset('selfPaced')}>
              Preset: Self-Paced
            </WfButton>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-semibold">Offering / Batch Label</label>
              <input
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="mt-1 w-full rounded border border-stone-400 px-3 py-1.5 text-sm"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold">Delivery Format</label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as DeliveryFormat)}
                  className="mt-1 w-full rounded border border-stone-400 bg-white px-2 py-1.5 text-sm"
                >
                  <option value="SMALL_GROUP">Small Group</option>
                  <option value="LARGE_GROUP">Large Group</option>
                  <option value="COHORT">Cohort</option>
                  <option value="ONE_TO_ONE">1-on-1 Private</option>
                  <option value="SELF_PACED">Self-Paced</option>
                  <option value="HYBRID">Hybrid</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold">Max Capacity (Configurable)</label>
                <input
                  type="number"
                  min={1}
                  placeholder={format === 'SELF_PACED' ? 'Unlimited' : 'e.g. 8 or 50'}
                  value={maxCapacity}
                  onChange={(e) => setMaxCapacity(e.target.value)}
                  className="mt-1 w-full rounded border border-stone-400 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold">Price (USD)</label>
                <input
                  type="number"
                  min={0}
                  value={priceUsd}
                  onChange={(e) => setPriceUsd(Number(e.target.value))}
                  className="mt-1 w-full rounded border border-stone-400 px-3 py-1.5 text-sm"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold">Schedule Summary</label>
                <input
                  value={scheduleSummary}
                  onChange={(e) => setScheduleSummary(e.target.value)}
                  className="mt-1 w-full rounded border border-stone-400 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="mt-1 w-full rounded border border-stone-400 px-3 py-1.5 text-sm"
                />
              </div>
            </div>
            <WfButton type="submit" className="w-full">
              + Publish Offering to Course
            </WfButton>
          </form>
        </WfCard>

        <WfCard>
          <h2 className="text-base font-bold">Active Offerings ({courseOfferings.length})</h2>
          <div className="mt-3 space-y-2.5">
            {courseOfferings.map((off) => (
              <div key={off.id} className="rounded border border-stone-300 p-3">
                <div className="flex items-center justify-between">
                  <WfBadge>{formatDeliveryLabel(off.format)}</WfBadge>
                  <span className="text-sm font-bold">${off.priceUsd}</span>
                </div>
                <p className="mt-1 text-sm font-semibold">{off.label}</p>
                <p className="text-xs text-stone-600">{off.scheduleSummary}</p>
                <p className="mt-1 text-xs font-medium">
                  Enrolled: {off.enrolledCount} / {off.maxCapacity ?? 'Unlimited'}
                </p>
              </div>
            ))}
          </div>
        </WfCard>
      </div>
    </div>
  );
}

export function InstructorSchedulingPage() {
  const { availability, addAvailabilitySlot, removeAvailabilitySlot } = usePrototype();
  const [dayOfWeek, setDayOfWeek] = useState<AvailabilitySlot['dayOfWeek']>('Thu');
  const [startTime, setStartTime] = useState('17:00');
  const [endTime, setEndTime] = useState('18:00');
  const [timezone, setTimezone] = useState('UTC+6');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    addAvailabilitySlot({ dayOfWeek, startTime, endTime, timezone });
  };

  return (
    <div className="space-y-6">
      <WfPageHeader
        eyebrow="Instructor Portal · Scenario 6"
        title="Scheduling & One-to-One Availability"
        description="Configure weekly 1-on-1 booking windows. Conflict detection prevents double-booking across all workspaces."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <WfCard>
          <h2 className="text-base font-bold">Add One-to-One Availability Slot</h2>
          <form onSubmit={handleAdd} className="mt-3 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold">Day of Week</label>
                <select
                  value={dayOfWeek}
                  onChange={(e) => setDayOfWeek(e.target.value as AvailabilitySlot['dayOfWeek'])}
                  className="mt-1 w-full rounded border border-stone-400 bg-white px-3 py-1.5 text-sm"
                >
                  {(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold">Timezone</label>
                <input
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="mt-1 w-full rounded border border-stone-400 px-3 py-1.5 text-sm"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold">Start Time</label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="mt-1 w-full rounded border border-stone-400 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold">End Time</label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="mt-1 w-full rounded border border-stone-400 px-3 py-1.5 text-sm"
                />
              </div>
            </div>
            <WfButton type="submit" className="w-full">
              + Save Availability Slot
            </WfButton>
          </form>
        </WfCard>

        <WfCard>
          <h2 className="text-base font-bold">Configured 1-on-1 Slots ({availability.length})</h2>
          <div className="mt-3 space-y-2">
            {availability.map((slot) => (
              <div key={slot.id} className="flex items-center justify-between rounded border border-stone-300 p-3">
                <div>
                  <p className="text-sm font-bold">
                    {slot.dayOfWeek} · {slot.startTime}–{slot.endTime} ({slot.timezone})
                  </p>
                  <WfBadge variant={slot.isBooked ? 'solid' : 'outline'}>
                    {slot.isBooked ? 'Booked by Student' : 'Open for Booking'}
                  </WfBadge>
                </div>
                {!slot.isBooked && (
                  <WfButton variant="secondary" onClick={() => removeAvailabilitySlot(slot.id)}>
                    Remove
                  </WfButton>
                )}
              </div>
            ))}
          </div>
        </WfCard>
      </div>
    </div>
  );
}

export function InstructorStudentsPage() {
  const { enrollments, showToast } = usePrototype();
  return (
    <div>
      <WfPageHeader
        eyebrow="Instructor Portal"
        title="Student Roster & Attendance"
        description="View enrolled learners by offering, mark live attendance, and review submissions."
      />
      <WfCard>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-stone-300 text-xs uppercase text-stone-500">
                <th className="py-2 pr-3">Student</th>
                <th className="py-2 pr-3">Offering</th>
                <th className="py-2 pr-3">Progress</th>
                <th className="py-2 pr-3">Attendance</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {enrollments.map((enr) => (
                <tr key={enr.id} className="border-b border-stone-200">
                  <td className="py-2.5 pr-3 font-medium">{enr.studentName}</td>
                  <td className="py-2.5 pr-3">{enr.offeringLabel}</td>
                  <td className="py-2.5 pr-3">{enr.progressPercent}%</td>
                  <td className="py-2.5 pr-3">{enr.attendancePercent}%</td>
                  <td className="py-2.5">
                    <WfButton variant="secondary" onClick={() => showToast(`Marked attendance present for ${enr.studentName}.`)}>
                      Mark Present
                    </WfButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </WfCard>
    </div>
  );
}
