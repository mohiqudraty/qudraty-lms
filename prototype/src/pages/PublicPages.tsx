import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { usePrototype } from '../context/PrototypeContext';
import {
  WfBadge,
  WfButton,
  WfCard,
  WfPageHeader,
  WfPlaceholder,
  formatDeliveryLabel,
} from '../components/WireframeUI';
import type { DeliveryFormat } from '../types/prototype';

export function LandingPage() {
  const { courses, offerings } = usePrototype();
  const published = courses.filter((c) => c.status === 'PUBLISHED');

  return (
    <div className="space-y-8">
      <WfCard className="p-6 sm:p-8">
        <div className="grid gap-6 lg:grid-cols-2 lg:items-center">
          <div>
            <WfBadge variant="solid">Qudraty LMS · Multi-Instructor Marketplace</WfBadge>
            <h1 className="mt-3 text-2xl font-bold sm:text-3xl">
              Learn Live, Self-Paced, or 1-on-1 — From Independent Instructors &amp; Verified Academies.
            </h1>
            <p className="mt-2 text-sm text-stone-600">
              One course curriculum, multiple delivery formats: 8-person small groups, 50-person live batches, private 1-on-1 coaching, recorded self-paced tracks, and hybrid programs.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link to="/discover">
                <WfButton>Explore Courses</WfButton>
              </Link>
              <Link to="/instructor/courses/new">
                <WfButton variant="secondary">Teach on Qudraty</WfButton>
              </Link>
              <Link to="/academy">
                <WfButton variant="secondary">For Academies</WfButton>
              </Link>
            </div>
          </div>
          <WfPlaceholder label="Hero Illustration / Platform Preview Wireframe" heightClass="h-52" />
        </div>
      </WfCard>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">Featured Published Courses</h2>
          <Link to="/discover" className="text-sm font-medium underline">
            View all courses →
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {published.map((course) => {
            const courseOfferings = offerings.filter((o) => o.courseId === course.id);
            return (
              <WfCard key={course.id}>
                <WfPlaceholder label={`Course Thumbnail: ${course.title}`} heightClass="h-28" />
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <WfBadge>{course.category}</WfBadge>
                  <WfBadge variant="outline">{course.level}</WfBadge>
                  <WfBadge variant="outline">{courseOfferings.length} Offerings</WfBadge>
                </div>
                <h3 className="mt-2 text-base font-bold">{course.title}</h3>
                <p className="mt-1 text-xs text-stone-600">{course.subtitle}</p>
                <div className="mt-4 flex items-center justify-between border-t border-stone-200 pt-3">
                  <span className="text-xs text-stone-600">
                    By <strong>{course.leadInstructorName}</strong> · {course.workspaceName}
                  </span>
                  <Link to={`/courses/${course.id}`}>
                    <WfButton variant="secondary">View Details</WfButton>
                  </Link>
                </div>
              </WfCard>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export function CourseDiscoveryPage() {
  const { courses, offerings } = usePrototype();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('ALL');
  const [format, setFormat] = useState<'ALL' | DeliveryFormat>('ALL');

  const published = courses.filter((c) => c.status === 'PUBLISHED');
  const categories = ['ALL', ...Array.from(new Set(published.map((c) => c.category)))];

  const filtered = published.filter((course) => {
    const matchesText =
      course.title.toLowerCase().includes(query.toLowerCase()) ||
      course.leadInstructorName.toLowerCase().includes(query.toLowerCase());
    const matchesCat = category === 'ALL' || course.category === category;
    const courseOfferings = offerings.filter((o) => o.courseId === course.id);
    const matchesFormat = format === 'ALL' || courseOfferings.some((o) => o.format === format);
    return matchesText && matchesCat && matchesFormat;
  });

  return (
    <div>
      <WfPageHeader
        eyebrow="Public Marketplace"
        title="Course Discovery"
        description="Search courses, filter by delivery model, and compare live vs. self-paced offerings."
      />

      <WfCard className="mb-6">
        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-stone-600">Search Course or Instructor</label>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. English Speaking, Tariq..."
              className="mt-1 w-full rounded border border-stone-400 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-600">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 w-full rounded border border-stone-400 bg-white px-3 py-1.5 text-sm"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-600">Delivery Format</label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as 'ALL' | DeliveryFormat)}
              className="mt-1 w-full rounded border border-stone-400 bg-white px-3 py-1.5 text-sm"
            >
              <option value="ALL">All Delivery Formats</option>
              <option value="SELF_PACED">Self-Paced Recorded</option>
              <option value="SMALL_GROUP">Small Group</option>
              <option value="LARGE_GROUP">Large Group</option>
              <option value="COHORT">Cohort</option>
              <option value="ONE_TO_ONE">Private 1-on-1</option>
              <option value="HYBRID">Hybrid</option>
            </select>
          </div>
        </div>
      </WfCard>

      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((course) => {
          const courseOfferings = offerings.filter((o) => o.courseId === course.id);
          return (
            <WfCard key={course.id}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <WfBadge>{course.category}</WfBadge>
                  <h2 className="mt-2 text-lg font-bold">{course.title}</h2>
                  <p className="mt-1 text-xs text-stone-600">{course.subtitle}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {courseOfferings.map((o) => (
                  <WfBadge key={o.id} variant="outline">
                    {formatDeliveryLabel(o.format)} · ${o.priceUsd}
                  </WfBadge>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-stone-200 pt-3 text-xs">
                <Link to={`/instructors/${course.leadInstructorId}`} className="underline">
                  Instructor: {course.leadInstructorName}
                </Link>
                <Link to={`/courses/${course.id}`}>
                  <WfButton>Compare {courseOfferings.length} Offerings →</WfButton>
                </Link>
              </div>
            </WfCard>
          );
        })}
      </div>
    </div>
  );
}

export function CourseDetailsPage() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const { courses, offerings, availability, enrollInOffering } = usePrototype();
  const course = courses.find((c) => c.id === courseId) ?? courses[0];
  const courseOfferings = offerings.filter((o) => o.courseId === course.id);
  const [selectedOfferingId, setSelectedOfferingId] = useState<string>(courseOfferings[0]?.id ?? '');
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');

  const selectedOffering = courseOfferings.find((o) => o.id === selectedOfferingId) ?? courseOfferings[0];
  const openSlots = availability.filter((s) => !s.isBooked);

  const handleEnroll = () => {
    if (!selectedOffering) return;
    if (selectedOffering.format === 'ONE_TO_ONE' && !selectedSlotId) return;
    enrollInOffering(selectedOffering.id, selectedOffering.format === 'ONE_TO_ONE' ? selectedSlotId : undefined);
    navigate('/student/courses');
  };

  return (
    <div className="space-y-6">
      <WfPageHeader
        eyebrow={`${course.category} · ${course.workspaceName}`}
        title={course.title}
        description={course.subtitle}
        actions={
          <Link to="/discover">
            <WfButton variant="secondary">← Back to Catalog</WfButton>
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: Shared Curriculum */}
        <div className="space-y-4 lg:col-span-2">
          <WfPlaceholder label="Course Promo Video / Preview Player" heightClass="h-48" />
          <WfCard>
            <h2 className="text-base font-bold">Shared Course Curriculum ({course.modules.length} Modules)</h2>
            <p className="mt-1 text-xs text-stone-500">
              All offerings of this course share this core syllabus while differing in class size, schedule, and live coaching.
            </p>
            <div className="mt-4 space-y-3">
              {course.modules.map((mod) => (
                <div key={mod.id} className="rounded border border-stone-300 p-3">
                  <h3 className="text-sm font-semibold">{mod.title}</h3>
                  <ul className="mt-2 space-y-1.5">
                    {mod.lessons.map((les) => (
                      <li key={les.id} className="flex items-center justify-between text-xs text-stone-700">
                        <span>
                          [{les.type}] {les.title}
                        </span>
                        <span className="text-stone-500">
                          {les.durationMinutes}m {les.isFreePreview ? '· Free Preview' : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </WfCard>
        </div>

        {/* Right: Compare & Select Offering */}
        <div className="space-y-4">
          <WfCard>
            <h2 className="text-base font-bold">Choose Your Delivery Offering</h2>
            <p className="mt-1 text-xs text-stone-500">
              Select a batch size or format to enroll (mock checkout).
            </p>
            <div className="mt-3 space-y-2.5">
              {courseOfferings.map((off) => {
                const isSelected = selectedOffering?.id === off.id;
                const remaining =
                  off.maxCapacity === null ? 'Unlimited seats' : `${Math.max(0, off.maxCapacity - off.enrolledCount)} / ${off.maxCapacity} seats left`;
                return (
                  <button
                    key={off.id}
                    type="button"
                    onClick={() => setSelectedOfferingId(off.id)}
                    className={`w-full rounded border p-3 text-left transition ${
                      isSelected ? 'border-2 border-stone-900 bg-stone-100' : 'border-stone-300 bg-white hover:bg-stone-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <WfBadge variant={isSelected ? 'solid' : 'default'}>{formatDeliveryLabel(off.format)}</WfBadge>
                      <span className="text-sm font-bold">${off.priceUsd}</span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold">{off.label}</p>
                    <p className="mt-0.5 text-xs text-stone-600">{off.scheduleSummary}</p>
                    <p className="mt-1 text-xs font-medium text-stone-700">Capacity: {remaining}</p>
                  </button>
                );
              })}
            </div>

            {selectedOffering?.format === 'ONE_TO_ONE' && (
              <div className="mt-4 rounded border border-stone-400 bg-stone-50 p-3">
                <p className="text-xs font-bold">Select Available 1-on-1 Slot:</p>
                <div className="mt-2 space-y-1.5">
                  {openSlots.map((slot) => (
                    <label key={slot.id} className="flex items-center gap-2 text-xs">
                      <input
                        type="radio"
                        name="slot"
                        value={slot.id}
                        checked={selectedSlotId === slot.id}
                        onChange={() => setSelectedSlotId(slot.id)}
                      />
                      <span>
                        {slot.dayOfWeek} · {slot.startTime}–{slot.endTime} ({slot.timezone})
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <WfButton
              className="mt-4 w-full"
              onClick={handleEnroll}
              disabled={!selectedOffering || (selectedOffering.format === 'ONE_TO_ONE' && !selectedSlotId)}
            >
              {selectedOffering?.format === 'ONE_TO_ONE' ? 'Book 1-on-1 Slot (Mock)' : 'Enroll in Selected Offering (Mock)'}
            </WfButton>
          </WfCard>
        </div>
      </div>
    </div>
  );
}

export function InstructorProfilePage() {
  const { courses, offerings, availability } = usePrototype();
  const instCourses = courses.filter((c) => c.leadInstructorId === 'inst-tariq' && c.status === 'PUBLISHED');

  return (
    <div className="space-y-6">
      <WfPageHeader
        eyebrow="Public Instructor Profile"
        title="Tariq Rahman"
        description="Verified Independent Instructor · Spoken English & IELTS Coach (Tariq Rahman Studio)"
      />
      <div className="grid gap-6 md:grid-cols-3">
        <WfCard>
          <WfPlaceholder label="Instructor Avatar" heightClass="h-32" />
          <p className="mt-3 text-sm text-stone-700">
            10+ years teaching workplace English &amp; IELTS speaking. Offers 8-seat small groups, 50-seat live batches, 1-on-1 clinics, and recorded tracks.
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <WfBadge>Verified Instructor</WfBadge>
            <WfBadge variant="outline">Rating 4.9</WfBadge>
          </div>
        </WfCard>
        <div className="space-y-4 md:col-span-2">
          <WfCard>
            <h2 className="text-base font-bold">Active Courses &amp; Offerings</h2>
            <div className="mt-3 space-y-2">
              {instCourses.map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded border border-stone-300 p-3">
                  <div>
                    <p className="text-sm font-bold">{c.title}</p>
                    <p className="text-xs text-stone-600">
                      {offerings.filter((o) => o.courseId === c.id).length} active offerings available
                    </p>
                  </div>
                  <Link to={`/courses/${c.id}`}>
                    <WfButton variant="secondary">Inspect</WfButton>
                  </Link>
                </div>
              ))}
            </div>
          </WfCard>
          <WfCard>
            <h2 className="text-base font-bold">Open 1-on-1 Availability Preview</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {availability
                .filter((s) => !s.isBooked)
                .map((s) => (
                  <WfBadge key={s.id} variant="outline">
                    {s.dayOfWeek} {s.startTime}–{s.endTime} ({s.timezone})
                  </WfBadge>
                ))}
            </div>
          </WfCard>
        </div>
      </div>
    </div>
  );
}

export function AcademyProfilePage() {
  const { academyInstructors, courses } = usePrototype();
  const academyCourses = courses.filter((c) => c.workspaceId === 'ws-apex-academy');

  return (
    <div className="space-y-6">
      <WfPageHeader
        eyebrow="Public Academy Profile"
        title="Apex Tech Academy"
        description="Verified Multi-Instructor Training Academy · Software Engineering & Cloud"
      />
      <div className="grid gap-6 md:grid-cols-3">
        <WfCard>
          <WfPlaceholder label="Academy Logo Banner" heightClass="h-28" />
          <p className="mt-3 text-sm text-stone-700">
            Structured engineering cohorts led by industry mentors, backed by dedicated operations staff and weekly code clinics.
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <WfBadge variant="solid">Verified Academy</WfBadge>
            <WfBadge variant="outline">{academyInstructors.length} Instructors</WfBadge>
          </div>
        </WfCard>
        <div className="space-y-4 md:col-span-2">
          <WfCard>
            <h2 className="text-base font-bold">Academy Instructors</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {academyInstructors.map((inst) => (
                <div key={inst.id} className="rounded border border-stone-300 p-3">
                  <p className="text-sm font-bold">{inst.name}</p>
                  <p className="text-xs text-stone-600">{inst.specialty}</p>
                </div>
              ))}
            </div>
          </WfCard>
          <WfCard>
            <h2 className="text-base font-bold">Published Academy Courses</h2>
            <div className="mt-3 space-y-2">
              {academyCourses.map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded border border-stone-300 p-3">
                  <div>
                    <p className="text-sm font-bold">{c.title}</p>
                    <p className="text-xs text-stone-600">Lead: {c.leadInstructorName}</p>
                  </div>
                  <Link to={`/courses/${c.id}`}>
                    <WfButton variant="secondary">View Course</WfButton>
                  </Link>
                </div>
              ))}
            </div>
          </WfCard>
        </div>
      </div>
    </div>
  );
}

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const navigate = useNavigate();
  const { showToast } = usePrototype();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    showToast(mode === 'login' ? 'Mock login successful (no real auth in Phase 03).' : 'Mock registration complete — Student role assigned.');
    navigate('/student');
  };

  return (
    <div className="mx-auto max-w-md">
      <WfCard>
        <WfBadge variant="outline">Prototype Mock Auth Screen</WfBadge>
        <h1 className="mt-2 text-xl font-bold">{mode === 'login' ? 'Sign In to Qudraty LMS' : 'Create Qudraty Account'}</h1>
        <p className="mt-1 text-xs text-stone-600">
          One unified account supports Student, Instructor, Academy &amp; Admin roles.
        </p>
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold">Full Name</label>
              <input required defaultValue="Amina Chowdhury" className="mt-1 w-full rounded border border-stone-400 px-3 py-1.5 text-sm" />
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold">Email</label>
            <input required type="email" defaultValue="amina@example.com" className="mt-1 w-full rounded border border-stone-400 px-3 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold">Password</label>
            <input required type="password" defaultValue="••••••••" className="mt-1 w-full rounded border border-stone-400 px-3 py-1.5 text-sm" />
          </div>
          <WfButton type="submit" className="w-full">
            {mode === 'login' ? 'Sign In (Mock)' : 'Create Account (Mock)'}
          </WfButton>
        </form>
        <div className="mt-4 border-t border-stone-200 pt-3 text-center text-xs">
          {mode === 'login' ? (
            <Link to="/auth/register" className="underline">
              Need an account? Register
            </Link>
          ) : (
            <Link to="/auth/login" className="underline">
              Already have an account? Sign In
            </Link>
          )}
        </div>
      </WfCard>
    </div>
  );
}
