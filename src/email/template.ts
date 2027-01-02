// HTML version of a notification email. Mail apps ignore stylesheets and most
// layout CSS, so this uses tables and inline styles.

export const PLATFORM_NAME = 'University Complaint and Issue Tracking Platform';

const BLUE = '#155dfc';
const TEXT = '#101828';
const MUTED = '#64697a';
const BORDER = '#e4e6ef';
const PAGE = '#f6f8fd';

// Icon names match the PNG files in public/email-icons.
export type EmailDetail = { icon: string; label: string; value: string };

type EmailContent = {
  heading: string;
  name: string;
  message: string;
  title?: string;
  description?: string;
  details: EmailDetail[];
  link: string | null;
  // Where the images live; null leaves them out.
  assetUrl: string | null;
};

function escape(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function emailHtml(content: EmailContent) {
  const { heading, name, message, title, description } = content;
  const { details, link, assetUrl } = content;

  const image = (file: string, size: number) =>
    `<img src="${escape(`${assetUrl}/${file}.png`)}" width="${size}" height="${size}" alt="" style="display:block">`;

  const logo = assetUrl
    ? `<td style="padding-right:12px">${image('email-logo', 36)}</td>`
    : '';

  const rows = details
    .map(({ icon, label, value }) => {
      const mark = assetUrl
        ? `<td width="28" style="padding:4px 10px 4px 0">${image(`email-icons/${icon}`, 28)}</td>`
        : '';
      return (
        `<tr>${mark}<td style="padding:4px 16px 4px 0;color:${MUTED};white-space:nowrap">${escape(label)}</td>` +
        `<td style="padding:4px 0;font-weight:600">${escape(value)}</td></tr>`
      );
    })
    .join('');

  const complaint = title
    ? `<div style="margin:0 0 20px;padding:16px;background:${PAGE};border-radius:8px">
<div style="font-size:16px;font-weight:600">${escape(title)}</div>
<div style="margin-top:6px;color:${MUTED}">${escape(description ?? '')}</div>
</div>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px;font-size:14px">${rows}</table>`
    : '';

  const button = link
    ? `<a href="${escape(link)}" style="display:inline-block;padding:11px 20px;background:${BLUE};color:#ffffff;border-radius:8px;font-weight:600;text-decoration:none">Open complaint</a>`
    : '';

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:${PAGE}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PAGE};font-family:Arial,Helvetica,sans-serif;color:${TEXT};font-size:14px;line-height:1.5">
<tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid ${BORDER};border-top:4px solid ${BLUE};border-radius:12px">
<tr><td style="padding:20px 24px;border-bottom:1px solid ${BORDER}">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>${logo}<td style="font-weight:700">${PLATFORM_NAME}</td></tr></table>
</td></tr>
<tr><td style="padding:24px">
<h1 style="margin:0 0 16px;font-size:20px">${escape(heading)}</h1>
<p style="margin:0 0 8px">Hello ${escape(name)},</p>
<p style="margin:0 0 20px">${escape(message)}</p>
${complaint}${button}
</td></tr>
<tr><td style="padding:16px 24px;border-top:1px solid ${BORDER};color:${MUTED};font-size:12px">This is an automatic message. Reply on the complaint page, not to this email.</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}
