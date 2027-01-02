import 'server-only';

import { PLATFORM_NAME } from '@/email/template';

export type Email = {
  to: { email: string; name: string };
  subject: string;
  text: string;
  html: string;
};

// Email is off until both variables are set.
export function emailSettings() {
  const url = process.env['EMAIL_SCRIPT_URL'];
  const secret = process.env['EMAIL_SCRIPT_SECRET'];
  return url && secret ? { url, secret } : null;
}

// Sends through the Google Apps Script web app in apps-script.gs.
export async function sendEmail({ to, subject, text, html }: Email) {
  const settings = emailSettings();
  if (!settings) return;

  const response = await fetch(settings.url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      secret: settings.secret,
      to: to.email,
      subject,
      text,
      html,
      name: PLATFORM_NAME,
    }),
    signal: AbortSignal.timeout(20000),
  });

  // The script answers 200 even when it fails, so the body decides.
  const body = await response.text();
  if (!response.ok || body !== 'sent') {
    throw new Error(
      `Email script returned ${response.status}: ${body.slice(0, 200)}`,
    );
  }
}
