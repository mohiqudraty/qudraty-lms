'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  addCourseResourceAction,
  archiveCourseAction,
  createLessonAction,
  createSectionAction,
  publishCourseAction,
  reorderLessonsAction,
  submitCourseForReviewAction,
  updateCourseAction,
} from '@/modules/catalog/actions';

interface BuilderCourse {
  id: string;
  title: string;
  subtitle: string | null;
  description: string;
  level: string;
  language: string;
  status: string;
  reviewFeedback: string | null;
  sections: {
    id: string;
    title: string;
    position: number;
    lessons: {
      id: string;
      title: string;
      description: string | null;
      type: string;
      position: number;
      videoAssetId: string | null;
      isFreePreview: boolean;
    }[];
  }[];
  resources: { id: string; title: string; storageKey: string; mimeType: string }[];
}

export function CourseBuilderWorkspace({ course }: { course: BuilderCourse }) {
  const router = useRouter();
  const [tab, setTab] = useState<'details' | 'curriculum' | 'publication'>('curriculum');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);

  const [title, setTitle] = useState(course.title);
  const [subtitle, setSubtitle] = useState(course.subtitle ?? '');
  const [description, setDescription] = useState(course.description);

  const [sectionTitle, setSectionTitle] = useState('');
  const [targetSectionId, setTargetSectionId] = useState(course.sections[0]?.id ?? '');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonDesc, setLessonDesc] = useState('');
  const [lessonType, setLessonType] = useState<'VIDEO' | 'TEXT' | 'RESOURCE'>('VIDEO');
  const [videoAssetId, setVideoAssetId] = useState('');
  const [contentMarkdown, setContentMarkdown] = useState('');
  const [isFreePreview, setIsFreePreview] = useState(false);

  const [resTitle, setResTitle] = useState('');
  const [resKey, setResKey] = useState('');

  async function handleSaveDetails(e: React.FormEvent) {
    e.preventDefault();
    const res = await updateCourseAction({ courseId: course.id, title, subtitle, description });
    if (!res.ok) return setFeedback({ kind: 'err', msg: res.error.message });
    setFeedback({ kind: 'ok', msg: 'Course draft saved.' });
    router.refresh();
  }

  async function handleAddSection(e: React.FormEvent) {
    e.preventDefault();
    const res = await createSectionAction({ courseId: course.id, title: sectionTitle });
    if (!res.ok) return setFeedback({ kind: 'err', msg: res.error.message });
    setSectionTitle('');
    setTargetSectionId(res.data.sectionId);
    setFeedback({ kind: 'ok', msg: 'Section added.' });
    router.refresh();
  }

  async function handleAddLesson(e: React.FormEvent) {
    e.preventDefault();
    const sectionId = targetSectionId || course.sections[0]?.id;
    if (!sectionId) return setFeedback({ kind: 'err', msg: 'Create a section first.' });
    const res = await createLessonAction({
      sectionId,
      title: lessonTitle,
      description: lessonDesc || null,
      type: lessonType,
      videoAssetId: lessonType === 'VIDEO' ? videoAssetId || null : null,
      contentMarkdown: lessonType === 'TEXT' ? contentMarkdown || null : null,
      isFreePreview,
    });
    if (!res.ok) return setFeedback({ kind: 'err', msg: res.error.message });
    setLessonTitle('');
    setLessonDesc('');
    setVideoAssetId('');
    setContentMarkdown('');
    setIsFreePreview(false);
    setFeedback({ kind: 'ok', msg: 'Lesson added to curriculum.' });
    router.refresh();
  }

  async function handleMoveLesson(sectionId: string, lessonIds: string[], index: number, delta: -1 | 1) {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= lessonIds.length) return;
    const copy = [...lessonIds];
    const [moved] = copy.splice(index, 1);
    if (!moved) return;
    copy.splice(nextIdx, 0, moved);
    const res = await reorderLessonsAction({ sectionId, orderedLessonIds: copy });
    if (!res.ok) return setFeedback({ kind: 'err', msg: res.error.message });
    setFeedback({ kind: 'ok', msg: 'Lesson order updated.' });
    router.refresh();
  }

  async function handleAddResource(e: React.FormEvent) {
    e.preventDefault();
    const res = await addCourseResourceAction({
      courseId: course.id,
      title: resTitle,
      storageKey: resKey,
    });
    if (!res.ok) return setFeedback({ kind: 'err', msg: res.error.message });
    setResTitle('');
    setResKey('');
    setFeedback({ kind: 'ok', msg: 'Downloadable resource attached.' });
    router.refresh();
  }

  async function handleTransition(kind: 'submit' | 'publish' | 'archive') {
    const res =
      kind === 'submit'
        ? await submitCourseForReviewAction({ courseId: course.id })
        : kind === 'publish'
          ? await publishCourseAction({ courseId: course.id })
          : await archiveCourseAction({ courseId: course.id });
    if (!res.ok) return setFeedback({ kind: 'err', msg: res.error.message });
    setFeedback({ kind: 'ok', msg: `Course status updated to ${res.data.status}.` });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Badge variant={course.status === 'PUBLISHED' ? 'success' : 'warning'}>{course.status}</Badge>
          <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">{course.title}</h1>
        </div>
        <Button variant="secondary" size="sm" asChild>
          <Link href={`/courses/${course.id}/offerings`}>Manage Offerings &amp; Schedule →</Link>
        </Button>
      </div>

      {feedback && (
        <div
          className={`rounded-md border px-4 py-2.5 text-xs font-semibold ${
            feedback.kind === 'ok'
              ? 'border-[#047857]/30 bg-[#ECFDF5] text-[#047857]'
              : 'border-[#B91C1C]/30 bg-[#FEF2F2] text-[#B91C1C]'
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {/* Course-Scoped Horizontal Tabs */}
      <div className="flex gap-1 border-b border-[#E2E8F0]">
        {(
          [
            ['details', 'Course Details'],
            ['curriculum', 'Curriculum & Resources'],
            ['publication', 'Publication Workflow'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`border-b-2 px-4 py-2 text-sm font-semibold ${
              tab === id ? 'border-[#2563EB] text-[#1E3A5F]' : 'border-transparent text-[#64748B]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'details' && (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>Edit Course Draft</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveDetails} className="space-y-3">
              <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
              <Input
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Short description"
              />
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
              />
              <Button type="submit" size="sm">
                Save Draft Changes
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {tab === 'curriculum' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            {course.sections.length === 0 ? (
              <Card>
                <CardContent className="p-6 text-sm text-[#64748B]">
                  No sections yet. Add your first section on the right.
                </CardContent>
              </Card>
            ) : (
              course.sections.map((sec) => {
                const ids = sec.lessons.map((l) => l.id);
                return (
                  <Card key={sec.id}>
                    <CardHeader>
                      <CardTitle className="text-sm">{sec.title}</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {sec.lessons.map((les, idx) => (
                        <div
                          key={les.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#E2E8F0] px-3 py-2 text-xs"
                        >
                          <div>
                            <Badge>{les.type}</Badge>{' '}
                            <span className="font-semibold text-[#0F172A]">{les.title}</span>
                            {les.isFreePreview && (
                              <Badge variant="success" className="ml-1.5">
                                Preview
                              </Badge>
                            )}
                            {les.description && (
                              <p className="mt-0.5 text-[#64748B]">{les.description}</p>
                            )}
                          </div>
                          <div className="flex gap-1">
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={idx === 0}
                              onClick={() => handleMoveLesson(sec.id, ids, idx, -1)}
                            >
                              ↑
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={idx === sec.lessons.length - 1}
                              onClick={() => handleMoveLesson(sec.id, ids, idx, 1)}
                            >
                              ↓
                            </Button>
                          </div>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                );
              })
            )}

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">
                  Downloadable Resources ({course.resources.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {course.resources.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded border border-[#E2E8F0] px-3 py-2 text-xs"
                  >
                    <span className="font-medium">{r.title}</span>
                    <span className="font-mono text-[#64748B]">{r.storageKey}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Add Section</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAddSection} className="space-y-2.5">
                  <Input
                    required
                    value={sectionTitle}
                    onChange={(e) => setSectionTitle(e.target.value)}
                    placeholder="Section 1: Foundations"
                  />
                  <Button type="submit" size="sm" className="w-full">
                    + Add Section
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Add Lesson</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAddLesson} className="space-y-2.5">
                  <select
                    value={targetSectionId || course.sections[0]?.id || ''}
                    onChange={(e) => setTargetSectionId(e.target.value)}
                    className="h-9 w-full rounded-md border border-[#CBD5E1] bg-white px-2 text-xs"
                  >
                    {course.sections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                  <Input
                    required
                    value={lessonTitle}
                    onChange={(e) => setLessonTitle(e.target.value)}
                    placeholder="Lesson title"
                  />
                  <Input
                    value={lessonDesc}
                    onChange={(e) => setLessonDesc(e.target.value)}
                    placeholder="Short lesson description"
                  />
                  <select
                    value={lessonType}
                    onChange={(e) => setLessonType(e.target.value as 'VIDEO' | 'TEXT' | 'RESOURCE')}
                    className="h-9 w-full rounded-md border border-[#CBD5E1] bg-white px-2 text-xs"
                  >
                    <option value="VIDEO">Video Lesson Reference</option>
                    <option value="TEXT">Text Lesson</option>
                    <option value="RESOURCE">Resource Lesson</option>
                  </select>
                  {lessonType === 'VIDEO' && (
                    <Input
                      value={videoAssetId}
                      onChange={(e) => setVideoAssetId(e.target.value)}
                      placeholder="Video asset ID / S3 key"
                    />
                  )}
                  {lessonType === 'TEXT' && (
                    <textarea
                      rows={3}
                      value={contentMarkdown}
                      onChange={(e) => setContentMarkdown(e.target.value)}
                      placeholder="Markdown lesson content..."
                      className="w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs"
                    />
                  )}
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={isFreePreview}
                      onChange={(e) => setIsFreePreview(e.target.checked)}
                    />
                    <span>Allow Free Preview</span>
                  </label>
                  <Button type="submit" size="sm" className="w-full">
                    + Add Lesson
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Attach Downloadable Resource</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAddResource} className="space-y-2.5">
                  <Input
                    required
                    value={resTitle}
                    onChange={(e) => setResTitle(e.target.value)}
                    placeholder="Practice Worksheet PDF"
                  />
                  <Input
                    required
                    value={resKey}
                    onChange={(e) => setResKey(e.target.value)}
                    placeholder="s3://qudraty-resources/worksheet.pdf"
                  />
                  <Button type="submit" variant="secondary" size="sm" className="w-full">
                    + Attach Resource
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {tab === 'publication' && (
        <Card className="max-w-xl">
          <CardHeader>
            <CardTitle>Publication Lifecycle</CardTitle>
            <CardDescription>
              Draft → Submitted for Review (`IN_REVIEW`) → Approved → Published → Archived
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm">
              Current Status: <Badge variant="brand">{course.status}</Badge>
            </p>
            {course.reviewFeedback && (
              <div className="rounded-md border border-[#B45309]/30 bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                <strong>Moderator Feedback:</strong> {course.reviewFeedback}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => handleTransition('submit')}>
                Submit for Review
              </Button>
              <Button size="sm" variant="secondary" onClick={() => handleTransition('publish')}>
                Publish Approved Course
              </Button>
              <Button size="sm" variant="secondary" onClick={() => handleTransition('archive')}>
                Archive Course
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
