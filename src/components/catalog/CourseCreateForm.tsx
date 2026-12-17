'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { createCourseAction } from '@/modules/catalog/actions';

interface CategoryOption {
  id: string;
  name: string;
  parentId: string | null;
}

export function CourseCreateForm({
  workspaceId,
  workspaceName,
  categories,
}: {
  workspaceId: string;
  workspaceName: string;
  categories: CategoryOption[];
}) {
  const router = useRouter();
  const rootCategories = categories.filter((c) => c.parentId === null);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState(rootCategories[0]?.id ?? '');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [level, setLevel] = useState<'Beginner' | 'Intermediate' | 'Advanced' | 'All Levels'>(
    'Intermediate'
  );
  const [language, setLanguage] = useState('en');
  const [thumbnailKey, setThumbnailKey] = useState('');
  const [objectivesText, setObjectivesText] = useState('');
  const [requirementsText, setRequirementsText] = useState('');
  const [audienceText, setAudienceText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const subOptions = categories.filter((c) => c.parentId === categoryId);

  const splitLines = (raw: string) =>
    raw
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const res = await createCourseAction({
      workspaceId,
      title,
      subtitle,
      description,
      categoryId,
      subcategoryId: subcategoryId || null,
      level,
      language,
      thumbnailKey: thumbnailKey || null,
      learningObjectives: splitLines(objectivesText),
      requirements: splitLines(requirementsText),
      targetAudience: splitLines(audienceText),
    });
    setPending(false);
    if (!res.ok) {
      setError(res.error.message);
      return;
    }
    router.push(`/courses/${res.data.courseId}`);
  }

  return (
    <Card className="max-w-3xl">
      <CardHeader>
        <CardTitle>Create Course Draft — {workspaceName}</CardTitle>
        <CardDescription>
          Define the reusable curriculum blueprint. Offerings and schedules are added separately in
          Phase 10.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-md border border-[#B91C1C]/30 bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C]">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold">Course Title *</label>
            <Input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. English Speaking Masterclass"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold">Short Description</label>
            <Input
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="One-sentence summary shown on marketplace cards"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold">Detailed Description *</label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the curriculum structure, projects, and expected outcomes..."
              className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold">Category *</label>
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setSubcategoryId('');
                }}
                className="h-10 w-full rounded-md border border-[#CBD5E1] bg-white px-3 text-sm"
              >
                {rootCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold">Subcategory</label>
              <select
                value={subcategoryId}
                onChange={(e) => setSubcategoryId(e.target.value)}
                className="h-10 w-full rounded-md border border-[#CBD5E1] bg-white px-3 text-sm"
              >
                <option value="">None</option>
                {subOptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold">Difficulty Level</label>
              <select
                value={level}
                onChange={(e) =>
                  setLevel(e.target.value as 'Beginner' | 'Intermediate' | 'Advanced' | 'All Levels')
                }
                className="h-10 w-full rounded-md border border-[#CBD5E1] bg-white px-3 text-sm"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
                <option value="All Levels">All Levels</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold">Language (ISO code)</label>
              <Input value={language} onChange={(e) => setLanguage(e.target.value)} placeholder="en" />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold">Thumbnail URL / Storage Key</label>
            <Input
              value={thumbnailKey}
              onChange={(e) => setThumbnailKey(e.target.value)}
              placeholder="s3://qudraty-media/thumbnails/course-cover.png"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold">Learning Objectives (1 per line)</label>
              <textarea
                rows={3}
                value={objectivesText}
                onChange={(e) => setObjectivesText(e.target.value)}
                className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold">Requirements (1 per line)</label>
              <textarea
                rows={3}
                value={requirementsText}
                onChange={(e) => setRequirementsText(e.target.value)}
                className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold">Target Audience (1 per line)</label>
              <textarea
                rows={3}
                value={audienceText}
                onChange={(e) => setAudienceText(e.target.value)}
                className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs"
              />
            </div>
          </div>

          <Button type="submit" disabled={pending}>
            {pending ? 'Creating Draft...' : 'Save Draft & Open Curriculum Builder →'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
