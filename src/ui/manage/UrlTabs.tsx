'use client';

import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { Tabs } from '@/ui/common/tabs';

// Keeps the open tab in the address so a refresh or shared link reopens it.
export function UrlTabs({
  value,
  param = 'tab',
  children,
}: {
  value: string;
  param?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <Tabs
      defaultValue={value}
      onValueChange={(next) =>
        router.replace(`?${param}=${next}`, { scroll: false })
      }
      className='gap-4'
    >
      {children}
    </Tabs>
  );
}
