'use client';

import { usePathname, useRouter } from 'next/navigation';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/ui/common/select';

const ALL = 'all';

type Props = {
  departments: { id: string; name: string }[];
  value?: string;
};

export function DepartmentSelect({ departments, value }: Props) {
  const router = useRouter();
  const pathname = usePathname();

  return (
    <Select
      value={value ?? ALL}
      onValueChange={(next) =>
        router.replace(
          next === ALL ? pathname : `${pathname}?department=${next}`,
        )
      }
    >
      <SelectTrigger aria-label='Department' className='w-full bg-card sm:w-56'>
        <SelectValue />
      </SelectTrigger>
      <SelectContent position='popper'>
        <SelectItem value={ALL}>All departments</SelectItem>
        {departments.map((d) => (
          <SelectItem key={d.id} value={d.id}>
            {d.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
