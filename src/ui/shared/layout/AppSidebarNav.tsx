'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/ui/common/sidebar';
import { Button } from '@/ui/common/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/common/tooltip';
import { cn } from '@/utils/cn';
import {
  navItems,
  primaryAction,
  type NavItem,
  type NavVariant,
} from './nav-items';

function NavMenu({
  items,
  pathname,
  onNavigate,
}: {
  items: NavItem[];
  pathname: string;
  onNavigate: () => void;
}) {
  return (
    <SidebarMenu>
      {items.map((item) => {
        const isActive =
          pathname === item.href ||
          (!item.exact && pathname.startsWith(`${item.href}/`)) ||
          item.activeOn?.test(pathname) === true;

        return (
          <SidebarMenuItem key={item.href}>
            <SidebarMenuButton
              asChild
              // The sliding highlight below replaces the built-in active background.
              isActive={false}
              // Shown as a tooltip only while the sidebar is an icon rail.
              tooltip={item.label}
              className={cn(
                'relative isolate h-10 gap-3 px-3 text-[15px] [&>svg]:size-5',
                // Icon rail: a centered square, label hidden.
                'group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0!',
                isActive && 'font-medium text-sidebar-accent-foreground',
              )}
            >
              <Link
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                onClick={onNavigate}
              >
                {isActive && (
                  <motion.span
                    layoutId='sidebar-active'
                    aria-hidden='true'
                    className='absolute inset-0 -z-10 rounded-md bg-sidebar-accent'
                    transition={{
                      type: 'spring',
                      stiffness: 500,
                      damping: 40,
                    }}
                  />
                )}
                <item.icon />
                <span className='group-data-[collapsible=icon]:hidden'>
                  {item.label}
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}

export function AppSidebarNav({ variant }: { variant: NavVariant }) {
  const pathname = usePathname();
  const { setOpenMobile, state, isMobile } = useSidebar();
  const action = primaryAction[variant];
  const actionActive = action ? pathname === action.href : false;
  const close = () => setOpenMobile(false);
  const main = navItems[variant].filter((item) => !item.group);
  const groups = new Map<string, NavItem[]>();
  for (const item of navItems[variant]) {
    if (item.group)
      groups.set(item.group, [...(groups.get(item.group) ?? []), item]);
  }

  return (
    <>
      <SidebarGroup>
        <SidebarGroupContent>
          {action && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  asChild
                  className={cn(
                    // bg-clip-border: the base button leaves a transparent 1px border that
                    // shows the sidebar through it as a light edge.
                    'mb-3 h-10 w-full justify-start gap-3 bg-clip-border px-3 text-[15px] shadow-sm [&_svg]:size-5',
                    'group-data-[collapsible=icon]:h-8 group-data-[collapsible=icon]:w-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0',
                    actionActive && 'bg-primary/80 shadow-none',
                  )}
                >
                  <Link
                    href={action.href}
                    aria-current={actionActive ? 'page' : undefined}
                    onClick={close}
                  >
                    <action.icon />
                    <span className='group-data-[collapsible=icon]:hidden'>
                      {action.label}
                    </span>
                  </Link>
                </Button>
              </TooltipTrigger>
              <TooltipContent
                side='right'
                hidden={state !== 'collapsed' || isMobile}
              >
                {action.label}
              </TooltipContent>
            </Tooltip>
          )}
          <NavMenu items={main} pathname={pathname} onNavigate={close} />
        </SidebarGroupContent>
      </SidebarGroup>
      {[...groups].map(([label, items]) => (
        // Headings fade out in the icon rail, so a divider keeps groups apart.
        <SidebarGroup
          key={label}
          className='group-data-[collapsible=icon]:border-t'
        >
          <SidebarGroupLabel>{label}</SidebarGroupLabel>
          <SidebarGroupContent>
            <NavMenu items={items} pathname={pathname} onNavigate={close} />
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </>
  );
}
