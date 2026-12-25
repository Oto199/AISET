// Google Apps Script: asks GitHub to refresh AISET's classes every 30 minutes, 09:00–23:30 Tbilisi time.
// GitHub's own timer never started a run for this repository, so this one does it. Setup: docs/setup.md, section 4.
// The GitHub key is kept in Project Settings → Script properties as GITHUB_KEY. Never paste it into this code.

// Run this once by hand. It starts the timer and does a first refresh.
function start() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('timer').timeBased().everyMinutes(30).create();
  refresh();
}

function timer() {
  const hour = Number(Utilities.formatDate(new Date(), 'Asia/Tbilisi', 'H'));
  if (hour >= 11) watch();
  if (hour >= 9) refresh();
}

// Emails you, at most once a day, when the schedule on the site is over 3 hours old. A working refresh keeps it under 2.5.
// Whatever breaks (a calendar, GitHub, the hosting), the site's copy gets old, so this notices it.
function watch() {
  let problem = '';
  try {
    const res = UrlFetchApp.fetch('https://aiset.tech/schedule.json?t=' + Date.now(), { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) problem = 'aiset.tech answered ' + res.getResponseCode() + ' for the schedule.';
    else {
      const hours = (Date.now() - new Date(JSON.parse(res.getContentText()).syncedAt).getTime()) / 36e5;
      if (!(hours <= 3)) problem = 'The schedule on aiset.tech was last updated ' + Math.round(hours) + ' hours ago.';
    }
  } catch (e) { problem = 'aiset.tech could not be read: ' + e.message; }
  if (problem) warn(problem);
}

function warn(problem) {
  const props = PropertiesService.getScriptProperties(), today = Utilities.formatDate(new Date(), 'Asia/Tbilisi', 'yyyy-MM-dd');
  if (props.getProperty('WARNED') === today) return;
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'AISET stopped updating', problem +
    '\n\nOpen the newest run to see why: https://github.com/Oto199/aiset/actions' +
    '\nIf it says a calendar lost most of its classes, compare it with the schedule page on iset.ge.');
  props.setProperty('WARNED', today);
}

// Run this once by hand after pasting the code: it asks for permission to email you and sends a test.
function testEmail() {
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'AISET warning test', 'Warnings work. You will get one like this if the schedule stops updating.');
}

function refresh() {
  const key = PropertiesService.getScriptProperties().getProperty('GITHUB_KEY');
  if (!key) throw new Error('Add GITHUB_KEY in Project Settings → Script properties first.');
  const res = UrlFetchApp.fetch('https://api.github.com/repos/Oto199/aiset/actions/workflows/refresh.yml/dispatches', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + key.trim(), Accept: 'application/vnd.github+json' },
    payload: JSON.stringify({ ref: 'main', inputs: { timer: 'true' } }),
  });
  const code = res.getResponseCode();
  if (code < 200 || code > 299) throw new Error('GitHub said ' + code + ': ' + res.getContentText().slice(0, 200)); // Google emails you about failures
  console.log('Refresh started');
}
