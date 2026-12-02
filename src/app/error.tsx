'use client';

import Link from 'next/link';
import { Home, RotateCw, TriangleAlert } from 'lucide-react';
import { Button } from '@/ui/common/button';
import { SystemPage } from '@/ui/common/SystemPage';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <SystemPage
      icon={TriangleAlert}
      title='Something went wrong'
      description={`An unexpected error occurred. Try again, or return home.${
        error.digest ? ` Reference: ${error.digest}.` : ''
      }`}
    >
      <Button onClick={reset}>
        <RotateCw />
        Try again
      </Button>
      <Button variant='outline' asChild>
        <Link href='/'>
          <Home />
          Go to home
        </Link>
      </Button>
    </SystemPage>
  );
}
