import type { ReactNode } from 'react';
import Link from 'next/link';
import {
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
import { formatAge, formatDate, formatDateTime, isoDate } from '@/utils/date';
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

// Phones often store the maker in lower case ("samsung SM-G960F").
const deviceName = (model: string) =>
  model.replace(/^[a-z]+(?=\s|$)/, (w) => w[0]!.toUpperCase() + w.slice(1));

function PhotoLine({
  photo: { takenAt, cameraModel },
  reportedAt,
}: {
  photo: Props['images']['photos'][number];
  reportedAt: Date;
}) {
  const device = cameraModel ? deviceName(cameraModel) : null;
  if (!takenAt) {
    return device
      ? `Taken on ${device}, date not recorded.`
      : 'No capture date or device recorded.';
  }
  const age = reportedAt.getTime() - takenAt.getTime();
  const when =
    age < -CLOCK_SLACK_MS
      ? 'after the report (check the date)'
      : age < 60_000
        ? 'just before the report'
        : `${formatAge(takenAt, reportedAt)} before the report`;
  return (
    <>
      Taken{' '}
      <Hint label={formatDateTime(takenAt)}>
        <time dateTime={isoDate(takenAt)}>{formatDate(takenAt)}</time>
      </Hint>
      , {when}
      {device ? `, on ${device}` : ''}.
      {age > OLD_PHOTO_MS && (
        <span className='font-medium text-amber-700'> Older than 7 days.</span>
      )}
    </>
  );
}

function cameraCheck(
  { total, withCamera, photos }: Props['images'],
  reportedAt: Date,
): Check {
  const label = 'Camera data';
  if (photos.every((p) => !p.takenAt && !p.cameraModel)) {
    return {
      icon: ImageIcon,
      label,
      tone: 'muted',
      text:
        withCamera > 0
          ? `Camera details found in ${withCamera} of ${plural(total, 'image')}, without a capture date or device.`
          : `No camera details in ${total === 1 ? 'the image' : 'these images'}. It may be a screenshot, edited, or saved from elsewhere.`,
    };
  }
  const suspect = photos.some((p) => {
    if (!p.takenAt) return false;
    const age = reportedAt.getTime() - p.takenAt.getTime();
    return age > OLD_PHOTO_MS || age < -CLOCK_SLACK_MS;
  });
  return {
    icon: Camera,
    label,
    tone: suspect ? 'warn' : 'good',
    text: (
      <ul className='space-y-1'>
        {photos.map((photo, i) => (
          <li key={i}>
            {photos.length > 1 && `Image ${i + 1}: `}
            <PhotoLine photo={photo} reportedAt={reportedAt} />
          </li>
        ))}
      </ul>
    ),
  };
}

function imageChecks(images: Props['images'], reportedAt: Date): Check[] {
  const { total, reused } = images;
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
    cameraCheck(images, reportedAt),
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
