import 'server-only';

const ENDPOINT = 'https://api.mailjet.com/v3.1/send';
const SENDER_NAME = 'University Complaint and Issue Tracking Platform';

export type Email = {
  to: { email: string; name: string };
  subject: string;
  text: string;
};

// Email is off until all three variables are set.
export function emailSettings() {
  const apiKey = process.env['MAILJET_API_KEY'];
  const secretKey = process.env['MAILJET_SECRET_KEY'];
  const from = process.env['EMAIL_FROM'];
  return apiKey && secretKey && from ? { apiKey, secretKey, from } : null;
}

export async function sendEmail({ to, subject, text }: Email) {
  const settings = emailSettings();
  if (!settings) return;

  const credentials = Buffer.from(
    `${settings.apiKey}:${settings.secretKey}`,
  ).toString('base64');

  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      authorization: `Basic ${credentials}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      Messages: [
        {
          From: { Email: settings.from, Name: SENDER_NAME },
          To: [{ Email: to.email, Name: to.name }],
          Subject: subject,
          TextPart: text,
          TrackOpens: 'disabled',
          TrackClicks: 'disabled',
        },
      ],
    }),
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    throw new Error(
      `Mailjet returned ${response.status}: ${await response.text()}`,
    );
  }
}
