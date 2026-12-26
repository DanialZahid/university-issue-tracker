'use client';

import { Printer } from 'lucide-react';
import { Button } from '@/ui/common/button';

export function PrintButton() {
  return (
    <Button variant='outline' className='print:hidden' onClick={() => print()}>
      <Printer />
      Print report
    </Button>
  );
}
