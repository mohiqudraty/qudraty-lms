import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function AdminDashboardShell() {
  return (
    <div className="space-y-4">
      <Badge variant="warning">Route Group Ready</Badge>
      <h1 className="text-2xl font-bold text-[#0F172A]">Platform Administration</h1>
      <Card>
        <CardHeader>
          <CardTitle>Governance, Moderation &amp; Finance Shell</CardTitle>
          <CardDescription>
            Instructor/Academy review queues, course moderation, refund execution, and payout
            settlements will be implemented in Phase 17.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-xs text-[#64748B]">
          Route group: <code className="font-mono">src/app/(dashboard)/admin/page.tsx</code>
        </CardContent>
      </Card>
    </div>
  );
}
