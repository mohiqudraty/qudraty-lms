import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function WorkspaceDashboardShell() {
  return (
    <div className="space-y-4">
      <Badge variant="brand">Route Group Ready</Badge>
      <h1 className="text-2xl font-bold text-[#0F172A]">Instructor &amp; Academy Workspace</h1>
      <Card>
        <CardHeader>
          <CardTitle>Multi-Workspace Shell</CardTitle>
          <CardDescription>
            Workspace creation, team RBAC, Course Builder, and Offering/Scheduling management will
            be implemented in Phases 08–10.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-xs text-[#64748B]">
          Route group: <code className="font-mono">src/app/(dashboard)/workspace/page.tsx</code>
        </CardContent>
      </Card>
    </div>
  );
}
