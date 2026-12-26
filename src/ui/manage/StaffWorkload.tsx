import { HardHat } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/ui/common/card';
import { TruncatedText } from '@/ui/common/TruncatedText';
import { formatEffort } from '@/utils/effort';

type Row = {
  id: string;
  name: string;
  isActive: boolean;
  department: string;
  open: number;
  minutes: number;
};

type Props = { rows: Row[]; showDepartment: boolean };

export function StaffWorkload({ rows, showDepartment }: Props) {
  const max = Math.max(1, ...rows.map((r) => r.minutes));

  return (
    <Card>
      <CardHeader>
        <CardTitle className='flex items-center gap-2'>
          <HardHat className='size-5' />
          Staff workload
        </CardTitle>
        <p className='text-sm text-muted-foreground'>
          Estimated effort of the open complaints assigned to each person.
        </p>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className='text-sm text-muted-foreground'>No staff added yet.</p>
        ) : (
          <ul className='space-y-3'>
            {rows.map((r) => (
              <li
                key={r.id}
                className='grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 text-sm sm:grid-cols-[14rem_minmax(0,1fr)_11rem]'
              >
                <div className='min-w-0'>
                  <TruncatedText className='font-medium'>
                    {r.isActive ? r.name : `${r.name} (inactive)`}
                  </TruncatedText>
                  {showDepartment && (
                    <TruncatedText className='text-xs text-muted-foreground'>
                      {r.department}
                    </TruncatedText>
                  )}
                </div>
                <span className='order-last col-span-2 h-2.5 overflow-hidden rounded-full bg-muted sm:order-none sm:col-span-1'>
                  <span
                    className='block h-full rounded-full'
                    style={{
                      width: `${(r.minutes / max) * 100}%`,
                      backgroundColor: '#2a78d6',
                    }}
                  />
                </span>
                <span className='text-right tabular-nums'>
                  {r.open === 0 ? (
                    <span className='text-muted-foreground'>No open work</span>
                  ) : (
                    <>
                      <span className='font-semibold'>
                        {formatEffort(r.minutes)}
                      </span>
                      <span className='text-muted-foreground'>
                        {` · ${r.open} open`}
                      </span>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
