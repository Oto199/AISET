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
  if (Number(Utilities.formatDate(new Date(), 'Asia/Tbilisi', 'H')) >= 9) refresh();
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
