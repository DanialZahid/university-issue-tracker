import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  Archive,
  ArrowLeft,
  History as HistoryIcon,
  Settings2,
  MessageSquareWarning,
  UserRound,
} from 'lucide-react';
import {
  findReusedImages,
  getAssignOptions,
  getComplaintForManager,
  listDepartments,
} from '@/db/manage';
import { getDuplicateInfo } from '@/db/duplicates';
import { Button } from '@/ui/common/button';
import { CopyButton } from '@/ui/common/CopyButton';
import { Card, CardContent, CardHeader, CardTitle } from '@/ui/common/card';
import { Separator } from '@/ui/common/separator';
import {
  ComplaintImages,
  ComplaintSummary,
  ComplaintTimeline,
  DetailItem,
  InfoRequestBanner,
} from '@/ui/shared/complaint';
import { PageHeader } from '@/ui/shared/layout';
import { BackdropTone } from '@/ui/shared/layout/BackdropTone';
import { complaintTone } from '@/ui/shared/layout/complaint-tone';
import {
  ArchiveControl,
  AssignStaff,
  ComplaintActions,
  ComplaintChecks,
  ForwardForm,
  NoteForm,
  RequestInfoDialog,
} from '@/ui/manage';
import { backQuery } from '@/schemas/queue-filters';
import { formatDateTime, formatRecent, isoDate } from '@/utils/date';
import { Hint } from '@/ui/common/Hint';
import { withQuery } from '@/utils/query';
import { requireManager } from '@/utils/session';
import { suggestReplies } from '@/automation/reply-suggestions';
import { listSavedReplies } from '@/db/saved-replies';
import { formatTicketNumber, parseTicketNumber } from '@/utils/ticket';

type Props = {
  params: Promise<{ ticket: string }>;
  searchParams: Promise<{ back?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { ticket } = await params;
  const number = parseTicketNumber(ticket);
  return { title: number === null ? 'Complaint' : formatTicketNumber(number) };
}

export default async function ManageComplaintPage({
  params,
  searchParams,
}: Props) {
  const { ticket } = await params;
  const { back } = await searchParams;
  const backTo = backQuery(back);
  const user = await requireManager();

  const ticketNumber = parseTicketNumber(ticket);
  if (ticketNumber === null) notFound();

  const [complaint, departments, savedReplies] = await Promise.all([
    getComplaintForManager(ticketNumber, user),
    listDepartments(),
    listSavedReplies(user.id),
  ]);

  if (!complaint) notFound();

  const [reused, duplicates, staff] = await Promise.all([
    findReusedImages(
      complaint.ticketNumber,
      complaint.attachments.map((a) => a.sha256),
      user,
    ),
    getDuplicateInfo(complaint.ticketNumber, user),
    getAssignOptions(user, complaint.department?.id ?? ''),
  ]);

  const archived = complaint.archivedAt !== null;
  const request = complaint.infoRequestedAt
    ? complaint.auditLogs.findLast((e) => e.action === 'INFO_REQUESTED')
    : undefined;

  return (
    <>
      <PageHeader
        title={formatTicketNumber(complaint.ticketNumber)}
        titleAction={
          <CopyButton
            value={formatTicketNumber(complaint.ticketNumber)}
            label='Copy ticket number'
          />
        }
        description='Review and update this complaint.'
        icon={MessageSquareWarning}
      />
      <Button asChild variant='ghost' size='sm' className='mb-4 -ml-2'>
        <Link href={withQuery('/manage', backTo)}>
          <ArrowLeft />
          Back to dashboard
        </Link>
      </Button>

      {complaint.infoRequestedAt && !archived && (
        <div className='mb-6'>
          <InfoRequestBanner
            title='Waiting for the submitter'
            message={request?.note}
            meta={
              <>
                Asked{' '}
                <Hint label={formatDateTime(complaint.infoRequestedAt)}>
                  <time dateTime={isoDate(complaint.infoRequestedAt)}>
                    {formatRecent(complaint.infoRequestedAt)}
                  </time>
                </Hint>
                {request?.performedBy ? ` by ${request.performedBy.name}` : ''}.
                They are notified and can answer from their complaint page.
              </>
            }
          />
        </div>
      )}

      <div className='grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]'>
        <div className='space-y-6'>
          <BackdropTone
            tone={complaintTone(complaint.status, complaint.priority)}
          />
          <ComplaintSummary complaint={complaint}>
            <DetailItem icon={UserRound} label='Submitted by'>
              {complaint.submittedBy.name}
              <span className='block text-sm font-normal text-muted-foreground'>
                {complaint.submittedBy.email}
              </span>
            </DetailItem>
            {complaint.archivedAt && (
              <DetailItem icon={Archive} label='Archived'>
                <time dateTime={isoDate(complaint.archivedAt)}>
                  {formatDateTime(complaint.archivedAt)}
                </time>
              </DetailItem>
            )}
          </ComplaintSummary>
          <ComplaintImages images={complaint.attachments} />

          <Card>
            <CardHeader>
              <CardTitle className='flex items-center gap-2'>
                <HistoryIcon className='size-5' />
                Audit trail
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ComplaintTimeline events={complaint.auditLogs} showActor />
            </CardContent>
          </Card>
        </div>

        <aside className='space-y-6 lg:sticky lg:top-6 lg:self-start'>
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center gap-2'>
                <Settings2 className='size-5' />
                Actions
              </CardTitle>
            </CardHeader>
            <CardContent className='space-y-6'>
              <ComplaintActions
                ticketNumber={complaint.ticketNumber}
                status={complaint.status}
                priority={complaint.priority}
                effortMinutes={complaint.estimatedEffortMinutes}
                archived={archived}
              />
              <Separator />
              <AssignStaff
                ticketNumber={complaint.ticketNumber}
                assignee={complaint.assignedStaff}
                staff={staff}
                locked={archived || complaint.status === 'RESOLVED'}
              />
              <Separator />
              <ForwardForm
                ticketNumber={complaint.ticketNumber}
                currentDepartmentId={complaint.department?.id ?? ''}
                departments={departments}
                archived={archived}
                resolved={complaint.status === 'RESOLVED'}
                back={back}
              />
              <Separator />
              <RequestInfoDialog
                ticketNumber={complaint.ticketNumber}
                pendingSince={complaint.infoRequestedAt}
                locked={archived || complaint.status === 'RESOLVED'}
              />
              <Separator />
              <NoteForm
                ticketNumber={complaint.ticketNumber}
                suggestions={suggestReplies({
                  submitterName: complaint.submittedBy.name,
                  ticket: formatTicketNumber(complaint.ticketNumber),
                  status: complaint.status,
                  category: complaint.category?.name ?? null,
                  location: complaint.location?.name ?? null,
                })}
                savedReplies={savedReplies}
                archived={archived}
              />
              <Separator />
              <ArchiveControl
                ticketNumber={complaint.ticketNumber}
                archived={archived}
                resolved={complaint.status === 'RESOLVED'}
              />
            </CardContent>
          </Card>

          <ComplaintChecks
            ticketNumber={complaint.ticketNumber}
            archived={archived}
            duplicates={duplicates}
            images={{
              total: complaint.attachments.length,
              withCamera: complaint.attachments.filter((a) => a.hasCameraExif)
                .length,
              reused,
              photos: complaint.attachments,
            }}
            reportedAt={complaint.createdAt}
          />
        </aside>
      </div>
    </>
  );
}
