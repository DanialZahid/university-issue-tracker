import { UserButton } from '@clerk/nextjs';
import { GraduationCap } from 'lucide-react';
import { Hint } from '@/ui/common/Hint';
import { TruncatedText } from '@/ui/common/TruncatedText';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
} from '@/ui/common/sidebar';
import { DepartmentIcon } from '@/ui/shared/department';
import type { UserRole } from '@/generated/prisma/enums';
import { AppSidebarNav } from './AppSidebarNav';
import { RoleIcon } from './RoleIcon';
import type { NavVariant } from './nav-items';

type AppSidebarProps = {
  variant: NavVariant;
  userName: string;
  userEmail: string;
  role: UserRole;
  roleLabel: string;
  departmentName?: string | null;
};

export function AppSidebar({
  variant,
  userName,
  userEmail,
  role,
  roleLabel,
  departmentName,
}: AppSidebarProps) {
  return (
    <Sidebar collapsible='icon'>
      {/* Brand only, same height as the top bar so their borders line up. */}
      <SidebarHeader className='h-14 justify-center border-b bg-linear-to-r from-primary/10 to-transparent px-4 py-0 group-data-[collapsible=icon]:px-0'>
        <div className='flex items-center gap-3 group-data-[collapsible=icon]:justify-center'>
          <div className='flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm'>
            <GraduationCap className='size-5' />
          </div>
          <p className='text-[13px] leading-tight font-semibold group-data-[collapsible=icon]:hidden'>
            University Complaint and Issue Tracking Platform
          </p>
        </div>
      </SidebarHeader>

      <SidebarContent className='pt-2'>
        <AppSidebarNav variant={variant} />
      </SidebarContent>

      <SidebarFooter className='gap-2.5 border-t bg-linear-to-t from-primary/8 to-transparent p-4 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:p-2'>
        <Hint
          label={
            <>
              <span className='block'>{userName}</span>
              <span className='block'>
                {departmentName ? `Head of ${departmentName}` : roleLabel}
              </span>
              <span className='block'>{userEmail}</span>
            </>
          }
          side='top'
        >
          <div className='flex min-w-0 items-center gap-3'>
            <span className='hidden md:flex'>
              <UserButton />
            </span>
            <p className='truncate text-sm font-medium group-data-[collapsible=icon]:hidden'>
              {userName}
            </p>
          </div>
        </Hint>
        {/* One pill: "Head of Administration" for heads, the role for everyone else. */}
        <span className='inline-flex max-w-full items-center gap-1.5 self-start rounded-full bg-card px-2.5 py-1 text-xs font-medium shadow-xs ring-1 ring-primary/20 group-data-[collapsible=icon]:hidden'>
          {departmentName ? (
            <>
              <DepartmentIcon
                name={departmentName}
                className='size-3.5 shrink-0 text-primary'
              />
              <TruncatedText>
                <span className='text-primary'>Head of</span>{' '}
                <span className='text-foreground'>{departmentName}</span>
              </TruncatedText>
            </>
          ) : (
            <>
              <RoleIcon
                role={role}
                className='size-3.5 shrink-0 text-primary'
              />
              <span className='truncate text-primary'>{roleLabel}</span>
            </>
          )}
        </span>
      </SidebarFooter>
    </Sidebar>
  );
}
