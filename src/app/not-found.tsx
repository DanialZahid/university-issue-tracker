import type { Metadata } from 'next';
import Link from 'next/link';
import { Home, SearchX } from 'lucide-react';
import { Button } from '@/ui/common/button';
import { SystemPage } from '@/ui/common/SystemPage';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <SystemPage
      icon={SearchX}
      code='404'
      title='Page not found'
      description='This page does not exist, or you do not have access to it. Check the address and try again.'
    >
      <Button asChild>
        <Link href='/'>
          <Home />
          Go to home
        </Link>
      </Button>
    </SystemPage>
  );
}
