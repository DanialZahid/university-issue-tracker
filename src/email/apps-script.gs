// Runs in Google Apps Script, not in the app. Deploy as a web app that
// executes as the sender's account, with access set to "Anyone".
// Add a script property named SECRET, matching EMAIL_SCRIPT_SECRET.

function doPost(e) {
  const secret = PropertiesService.getScriptProperties().getProperty('SECRET');
  const data = JSON.parse(e.postData.contents);
  if (!secret || data.secret !== secret) return reply('denied');

  MailApp.sendEmail({
    to: data.to,
    subject: data.subject,
    body: data.text,
    htmlBody: data.html,
    name: data.name,
  });
  return reply('sent');
}

function reply(text) {
  return ContentService.createTextOutput(text);
}
