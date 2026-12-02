import 'server-only';

export function isUniversityEmail(email: string) {
  const domain = process.env['UNIVERSITY_EMAIL_DOMAIN']?.trim().toLowerCase();
  if (!domain) return false;
  return email.trim().toLowerCase().endsWith(`@${domain}`);
}

export function isSuperuserEmail(email: string) {
  const list = (process.env['SUPERUSER_EMAILS'] ?? '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.trim().toLowerCase());
}

// Student formats: name.12345.ac@ and iu12-1234-5678@
const STUDENT_LOCAL_PARTS = [
  /^[a-z][a-z.]*\.\d+\.ac$/,
  /^iu\d{2}-\d{4}-\d{4}$/,
];

export function isStudentEmail(email: string) {
  const local = email.trim().toLowerCase().split('@')[0] ?? '';
  return STUDENT_LOCAL_PARTS.some((pattern) => pattern.test(local));
}
