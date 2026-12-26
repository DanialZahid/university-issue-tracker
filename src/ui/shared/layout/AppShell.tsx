import { Suspense } from 'react';
import { cookies } from 'next/headers';
import { UserButton } from '@clerk/nextjs';
import { getDepartmentName } from '@/db/user';
import { UserRole } from '@/generated/prisma/enums';
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from '@/ui/common/sidebar';
import { ViewAsBar } from '@/demo/ViewAsBar'; // TEMPORARY demo
import { Hint } from '@/ui/common/Hint';
import { isManager, roleLabels } from '@/utils/role';
import { PageFade } from '@/ui/motion';
import { AppSidebar } from './AppSidebar';
import { Breadcrumbs } from './Breadcrumbs';
// Direct path: the layout barrel also exports server-only components.
import { NotificationBell } from './NotificationBell';

type AppShellProps = {
  user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    departmentId: string | null;
  };
  children: React.ReactNode;
};

export async function AppShell({ user, children }: AppShellProps) {
  const departmentName =
    user.role === UserRole.DEPARTMENT_HEAD
      ? await getDepartmentName(user.departmentId)
      : null;

  // The sidebar writes this cookie when toggled; anything but "false" is open.
  const sidebarOpen = (await cookies()).get('sidebar_state')?.value !== 'false';

  return (
    <SidebarProvider defaultOpen={sidebarOpen}>
      <AppSidebar
        variant={
          user.role === UserRole.SUPERUSER
            ? 'superuser'
            : isManager(user.role)
              ? 'manage'
              : 'user'
        }
        userName={user.name}
        userEmail={user.email}
        role={user.role}
        roleLabel={roleLabels[user.role]}
        departmentName={departmentName}
      />
      {/* min-w-0: lets wide content shrink instead of widening the page. */}
      <SidebarInset className='min-w-0'>
        <div aria-hidden='true' className='app-backdrop' />
        <header className='sticky top-0 z-10 flex h-14 items-center gap-1 border-b bg-background/90 px-4 backdrop-blur'>
          <Hint label='Toggle sidebar'>
            <SidebarTrigger />
          </Hint>
          <span
            aria-hidden='true'
            className='mx-3 h-5 w-px shrink-0 bg-border'
          />
          <Suspense>
            <Breadcrumbs />
          </Suspense>
          <div className='ml-auto flex items-center gap-3'>
            <ViewAsBar />
            <NotificationBell />
            {/* Phones: the sidebar is a modal sheet, and Clerk's account menu
                opens outside it, where the sheet blocks taps. So on phones the
                account button lives here instead of in the sidebar. */}
            <span className='flex md:hidden'>
              <UserButton />
            </span>
          </div>
        </header>
        <main className='relative z-[1] mx-auto w-full max-w-7xl flex-1 p-4 md:p-6'>
          <PageFade>{children}</PageFade>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
