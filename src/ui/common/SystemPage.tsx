import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

type Props = {
  icon: LucideIcon;
  title: string;
  description: string;
  code?: string;
  children?: ReactNode;
};

export function SystemPage({
  icon: Icon,
  title,
  description,
  code,
  children,
}: Props) {
  return (
    <main className='flex min-h-svh items-center justify-center bg-linear-to-b from-primary/10 via-background to-background p-4'>
      <div className='glow w-full max-w-md'>
        <div className='rounded-2xl border bg-card p-8 text-center shadow-sm'>
          <span className='mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary'>
            <Icon className='size-7' />
          </span>
          {code && (
            <p className='text-sm font-medium text-muted-foreground'>{code}</p>
          )}
          <h1 className='text-xl font-semibold tracking-tight'>{title}</h1>
          <p className='mt-2 text-sm text-muted-foreground'>{description}</p>
          {children && (
            <div className='mt-6 flex flex-col gap-2'>{children}</div>
          )}
        </div>
      </div>
    </main>
  );
}
