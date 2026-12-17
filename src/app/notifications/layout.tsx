import { AppShell } from '@/ui/shared/layout';
import { requireUser } from '@/utils/session';

export default async function NotificationsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  return <AppShell user={user}>{children}</AppShell>;
}
