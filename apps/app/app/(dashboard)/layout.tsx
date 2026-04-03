'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@repo/auth/hooks';
import {
  LayoutDashboard,
  ArrowLeftRight,
  Store,
  BarChart3,
  MessageSquare,
  Rss,
  Shield,
  Settings,
  LogOut,
  Bot,
} from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from '@repo/design-system/components/ui/sidebar';
import { Separator } from '@repo/design-system/components/ui/separator';
import type { ReactNode } from 'react';

const NAV_ITEMS = [
  { href: '/portfolio', label: 'Portfolio', icon: LayoutDashboard },
  { href: '/positions', label: 'Positions', icon: ArrowLeftRight },
  { href: '/strategies', label: 'Strategies', icon: Store },
  { href: '/performance', label: 'Performance', icon: BarChart3 },
  { href: '/chat', label: 'Chat', icon: MessageSquare },
  { href: '/feed', label: 'Feed', icon: Rss },
  { href: '/governance', label: 'Governance', icon: Shield },
  { href: '/settings', label: 'Settings', icon: Settings },
];

function DashboardSidebar() {
  const pathname = usePathname();
  const { signOut } = useAuth();

  return (
    <Sidebar className="w-[260px]">
      <SidebarHeader className="px-6 py-6">
        <Link href="/portfolio" className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary shadow-lg shadow-primary/20">
            <svg className="h-5 w-5 text-primary-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
            </svg>
          </div>
          <span className="font-bold text-xl tracking-tight">Sora</span>
        </Link>
      </SidebarHeader>
      <SidebarContent className="px-3">
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton asChild isActive={isActive} className="h-12 px-4 text-[15px] rounded-xl gap-3.5">
                      <Link href={item.href}>
                        <item.icon className="h-5 w-5 shrink-0" />
                        <span className="font-medium">{item.label}</span>
                        {isActive && <span className="ml-auto text-muted-foreground">&#8250;</span>}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="px-5 py-5 space-y-3">
        <button
          type="button"
          onClick={() => signOut()}
          className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-muted-foreground text-[15px] transition-colors hover:bg-muted/40 hover:text-foreground"
        >
          <LogOut className="h-5 w-5" />
          <span>Sign out</span>
        </button>
      </SidebarFooter>
    </Sidebar>
  );
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const { ready, authenticated } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (ready && !authenticated) {
      router.replace('/login');
    }
  }, [ready, authenticated, router]);

  if (!ready || !authenticated) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-muted border-t-primary" />
      </div>
    );
  }

  return (
    <SidebarProvider>
      <DashboardSidebar />
      <SidebarInset>
        <header className="flex h-14 items-center px-8 lg:hidden">
          <SidebarTrigger />
        </header>
        <main className="flex-1 overflow-auto px-8 py-8">{children}</main>
        {pathname !== '/chat' && (
          <Link
            href="/chat"
            className="fixed right-8 bottom-8 z-50 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-xl shadow-primary/20 transition-all hover:scale-105"
          >
            <Bot className="h-6 w-6" />
          </Link>
        )}
      </SidebarInset>
    </SidebarProvider>
  );
}
