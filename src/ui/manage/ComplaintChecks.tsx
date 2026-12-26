import type { ReactNode } from 'react';
import Link from 'next/link';
import {
  CalendarClock,
  Camera,
  Copy,
  CopyX,
  ImageIcon,
  ImageOff,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/ui/common/card';
import { Hint } from '@/ui/common/Hint';
import { cn } from '@/utils/cn';
import { formatAge, formatDateTime, isoDate } from '@/utils/date';
import { formatTicketNumber } from '@/utils/ticket';
import type { DuplicateInfo } from '@/db/duplicates';
import { DuplicateCheck } from './DuplicateCheck';

type Props = {
  ticketNumber: number;
  archived: boolean;
  duplicates: DuplicateInfo;
  images: {
    total: number;
    withCamera: number;
    reused: { images: number; tickets: number[]; elsewhere: number };
    photos: { takenAt: Date | null; cameraModel: string | null }[];
  };
  reportedAt: Date;
};

type Check = {
  icon: LucideIcon;
  label: string;
  text: ReactNode;
  tone: 'muted' | 'good' | 'warn';
};

const TONES = {
  muted: 'bg-muted text-muted-foreground',
  good: 'bg-emerald-50 text-emerald-700',
  warn: 'bg-amber-50 text-amber-700',
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function ReusedText({ reused }: { reused: Props['images']['reused'] }) {
  const { images, tickets, elsewhere } = reused;
  return (
    <>
      {images === 1 ? 'This image is' : `${images} images are`} also attached to{' '}
      {tickets.map((t, i) => (
        <span key={t}>
          {i > 0 && ', '}
          <Link
            href={`/manage/complaints/${formatTicketNumber(t)}`}
            className='font-medium text-foreground underline-offset-4 hover:underline'
          >
            {formatTicketNumber(t)}
          </Link>
        </span>
      ))}
      {tickets.length > 0 && elsewhere > 0 && ' and '}
      {elsewhere > 0 &&
        `${plural(elsewhere, 'complaint')} in other departments`}
      .
    </>
  );
}

const OLD_PHOTO_MS = 7 * 86_400_000;
// Allows for a phone clock that runs slightly fast.
const CLOCK_SLACK_MS = 10 * 60_000;

function photoCheck(
  photos: Props['images']['photos'],
  reportedAt: Date,
): Check {
  const label = 'Photo date and device';
  if (photos.every((p) => !p.takenAt && !p.cameraModel)) {
    return {
      icon: CalendarClock,
      label,
      text: 'No capture date or device recorded.',
      tone: 'muted',
    };
  }
  const age = (takenAt: Date) => reportedAt.getTime() - takenAt.getTime();
  const suspect = photos.some(
    (p) =>
      p.takenAt &&
      (age(p.takenAt) > OLD_PHOTO_MS || age(p.takenAt) < -CLOCK_SLACK_MS),
  );
  return {
    icon: CalendarClock,
    label,
    tone: suspect ? 'warn' : 'good',
    text: (
      <ul className='space-y-1'>
        {photos.map((photo, i) => (
          <li key={i}>
            {photos.length > 1 && `Image ${i + 1}: `}
            {photo.takenAt ? (
              <>
                Taken{' '}
                <Hint label={formatDateTime(photo.takenAt)}>
                  <time dateTime={isoDate(photo.takenAt)}>
                    {age(photo.takenAt) < -CLOCK_SLACK_MS
                      ? 'after the report (check the date)'
                      : age(photo.takenAt) < 60_000
                        ? 'just before the report'
                        : `${formatAge(photo.takenAt, reportedAt)} before the report`}
                  </time>
                </Hint>
              </>
            ) : (
              'Date not recorded'
            )}
            {photo.cameraModel ? ` on ${photo.cameraModel}` : ''}.
            {photo.takenAt && age(photo.takenAt) > OLD_PHOTO_MS && (
              <span className='font-medium text-amber-700'>
                {' '}
                Older than 7 days.
              </span>
            )}
          </li>
        ))}
      </ul>
    ),
  };
}

function imageChecks(
  { total, withCamera, reused, photos }: Props['images'],
  reportedAt: Date,
): Check[] {
  if (total === 0) {
    return [
      {
        icon: ImageOff,
        label: 'Image checks',
        text: 'No images attached.',
        tone: 'muted',
      },
    ];
  }
  const found = reused.images > 0;
  return [
    {
      icon: withCamera > 0 ? Camera : ImageIcon,
      label: 'Camera data',
      text:
        withCamera > 0
          ? `${withCamera} of ${plural(total, 'image')} carry camera details, so they were likely taken on a phone or camera.`
          : `No camera details in ${total === 1 ? 'the image' : 'these images'}. It may be a screenshot, edited, or saved from elsewhere.`,
      tone: withCamera > 0 ? 'good' : 'muted',
    },
    photoCheck(photos, reportedAt),
    {
      icon: found ? CopyX : Copy,
      label: 'Reused images',
      text: found ? (
        <ReusedText reused={reused} />
      ) : (
        'Not attached to any other complaint.'
      ),
      tone: found ? 'warn' : 'good',
    },
  ];
}

export function ComplaintChecks({
  ticketNumber,
  archived,
  duplicates,
  images,
  reportedAt,
}: Props) {
  const flagged = duplicates.matches.length > 0 || duplicates.original !== null;
  const checks: Check[] = [
    ...imageChecks(images, reportedAt),
    {
      icon: Copy,
      label: 'Possible duplicates',
      text: (
        <DuplicateCheck
          ticketNumber={ticketNumber}
          info={duplicates}
          locked={archived}
        />
      ),
      tone: flagged ? 'warn' : 'good',
    },
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle className='flex items-center gap-2'>
          <ShieldCheck className='size-5' />
          Automated checks
        </CardTitle>
      </CardHeader>
      <CardContent className='space-y-5'>
        {checks.map(({ icon: Icon, label, text, tone }) => (
          <div key={label} className='flex items-start gap-3.5'>
            <span
              className={cn(
                'flex size-11 shrink-0 items-center justify-center rounded-xl',
                TONES[tone],
              )}
            >
              <Icon className='size-5' />
            </span>
            <div className='min-w-0'>
              <p className='font-medium'>{label}</p>
              <div className='mt-0.5 text-sm text-muted-foreground'>{text}</div>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
