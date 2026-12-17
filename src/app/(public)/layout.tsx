import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1E3A5F] text-sm font-bold text-white">
              Q
            </span>
            <span className="text-base font-bold tracking-tight text-[#1E3A5F]">Qudraty LMS</span>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-[#475569] md:flex">
            <Link href="/marketplace" className="hover:text-[#0F172A]">
              Marketplace
            </Link>
            <Link href="/categories" className="hover:text-[#0F172A]">
              Categories
            </Link>
            <Link href="/student" className="hover:text-[#0F172A]">
              Student Portal
            </Link>
            <Link href="/workspace" className="hover:text-[#0F172A]">
              Teach / Academy
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/login">Sign In</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/register">Get Started</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6">{children}</main>

      <footer className="border-t border-[#E2E8F0] bg-white py-6 text-center text-xs text-[#64748B]">
        Qudraty LMS · Modular Monolith Foundation (Phase 07)
      </footer>
    </div>
  );
}
