import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="border-b border-[#E2E8F0] bg-white p-4 lg:w-60 lg:shrink-0 lg:border-b-0 lg:border-r">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#1E3A5F] text-xs font-bold text-white">
            Q
          </span>
          <span className="text-sm font-bold text-[#1E3A5F]">Qudraty LMS</span>
        </Link>
        <nav className="mt-6 flex flex-row gap-2 overflow-x-auto lg:flex-col">
          <Button variant="ghost" size="sm" className="justify-start" asChild>
            <Link href="/student">Student Portal</Link>
          </Button>
          <Button variant="ghost" size="sm" className="justify-start" asChild>
            <Link href="/workspace">Instructor &amp; Academy</Link>
          </Button>
          <Button variant="ghost" size="sm" className="justify-start" asChild>
            <Link href="/admin">Platform Admin</Link>
          </Button>
          <Button variant="ghost" size="sm" className="justify-start" asChild>
            <Link href="/">← Public Site</Link>
          </Button>
        </nav>
      </aside>
      <main className="flex-1 p-6 lg:p-8">{children}</main>
    </div>
  );
}
