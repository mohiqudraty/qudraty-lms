import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function StudentDashboardShell() {
  return (
    <div className="space-y-4">
      <Badge variant="success">Route Group Ready</Badge>
      <h1 className="text-2xl font-bold text-[#0F172A]">Student Portal</h1>
      <Card>
        <CardHeader>
          <CardTitle>Learning Environment Shell</CardTitle>
          <CardDescription>
            Student enrollments, protected video lessons, live classes, and certificates will be
            implemented in Phases 12–15.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-xs text-[#64748B]">
          Route group: <code className="font-mono">src/app/(dashboard)/student/page.tsx</code>
        </CardContent>
      </Card>
    </div>
  );
}
