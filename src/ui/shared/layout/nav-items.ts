import {
  ArrowRightLeft,
  Bell,
  Building2,
  ChartNoAxesCombined,
  ClipboardList,
  FilePlus2,
  LayoutDashboard,
  ListOrdered,
  Megaphone,
  Tags,
  UserCog,
  type LucideIcon,
} from 'lucide-react';

export type NavVariant = 'manage' | 'superuser' | 'user';

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  exact?: boolean;
  // Other paths that also highlight this item, such as detail pages.
  activeOn?: RegExp;
  // Items with a group are listed under that heading, after the main menu.
  group?: string;
};

export const SETTINGS_GROUP = 'Platform settings';
export const REPORTING_GROUP = 'Reporting';

export const submitItem: NavItem = {
  label: 'Submit a complaint',
  href: '/complaints/new',
  icon: FilePlus2,
};

// Shown as a filled button above the menu instead of a menu item.
export const primaryAction: Partial<Record<NavVariant, NavItem>> = {
  user: submitItem,
  manage: submitItem,
  superuser: submitItem,
};

const boardItem: NavItem = {
  label: 'Campus issue board',
  href: '/board',
  icon: Megaphone,
};

const notificationsItem: NavItem = {
  label: 'Notifications',
  href: '/notifications',
  icon: Bell,
};

// Department work first, then what the manager does as a reporter, then
// (superuser only) the platform settings. Submitting is the filled button.
function managerItems(extra: NavItem[] = []): NavItem[] {
  return [
    {
      label: 'Dashboard',
      href: '/manage',
      icon: LayoutDashboard,
      exact: true,
      activeOn: /^\/manage\/complaints\//,
    },
    {
      label: 'Resolve first',
      href: '/manage/resolve-first',
      icon: ListOrdered,
    },
    { label: 'Insights', href: '/manage/insights', icon: ChartNoAxesCombined },
    {
      label: 'Forwarded out',
      href: '/manage/forwarded',
      icon: ArrowRightLeft,
    },
    {
      label: 'My complaints',
      href: '/complaints',
      icon: ClipboardList,
      exact: true,
      activeOn: /^\/complaints\/(?!new$)/,
      group: REPORTING_GROUP,
    },
    { ...boardItem, group: REPORTING_GROUP },
    { ...notificationsItem, group: REPORTING_GROUP },
    ...extra,
  ];
}

export const navItems: Record<NavVariant, NavItem[]> = {
  user: [
    {
      label: 'My complaints',
      href: '/complaints',
      icon: ClipboardList,
      exact: true,
      activeOn: /^\/complaints\/(?!new$)/,
    },
    boardItem,
    notificationsItem,
  ],
  manage: managerItems(),
  superuser: managerItems([
    {
      label: 'Departments and staff',
      href: '/manage/departments',
      icon: Building2,
      group: SETTINGS_GROUP,
    },
    {
      label: 'Users and roles',
      href: '/manage/users',
      icon: UserCog,
      group: SETTINGS_GROUP,
    },
    {
      label: 'Categories and locations',
      href: '/manage/categories',
      icon: Tags,
      group: SETTINGS_GROUP,
    },
  ]),
};
