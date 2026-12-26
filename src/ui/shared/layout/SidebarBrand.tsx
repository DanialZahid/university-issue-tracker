'use client';

import { GraduationCap } from 'lucide-react';
import { useSidebar } from '@/ui/common/sidebar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/common/tooltip';

const NAME = 'University Complaint and Issue Tracking Platform';

// In the icon rail only the logo is left, so it carries the name as a tooltip.
export function SidebarBrand() {
  const { state, isMobile } = useSidebar();

  return (
    <div className='flex items-center gap-3 group-data-[collapsible=icon]:justify-center'>
      <Tooltip>
        <TooltipTrigger asChild>
          <div className='flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm'>
            <GraduationCap className='size-5' />
          </div>
        </TooltipTrigger>
        <TooltipContent side='right' hidden={state !== 'collapsed' || isMobile}>
          {NAME}
        </TooltipContent>
      </Tooltip>
      <p className='text-[13px] leading-tight font-semibold group-data-[collapsible=icon]:hidden'>
        {NAME}
      </p>
    </div>
  );
}
