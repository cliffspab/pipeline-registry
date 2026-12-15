/* Desk Docs sync.
   Keeps the desk Google Docs level with the live builds, in place: same Doc, same name, same link.
   Runs in the Google account that owns the Docs. Run install() once; it then runs every hour.
   Run syncDocs() by hand for an immediate update. The addendum is never touched. */

const LIVE = 'https://cliffspab.github.io/pipeline-registry/live/';

// Label, live file, Doc ID.
const DOCS = [
  ['thai-places', 'thai-places.md', '1ZpTYa15Y0NRhe07O1ts0tA3XEN-zAUnRWJP0KWCPmE0'],
  ['directory', 'directory.md', '1B5ODMvkp_GcA6ArUirRk3NX7FDM_kkr6FOGKnKrFvqw'],
  ['check', 'check.md', '1eJvcFFSzCe37pmNjhrfG_MWserIb1vAXwC24egCi0GM'],
  ['pr', 'pr.md', '1CVlxGN6jC0NxjoOjlzcXYACgyfl4cTtqp2z1JV-Fc0A'],
  ['photo', 'photo.md', '1hobgjtHU3exWz3z-Wh2zFhveWgDLD4K6YcxBLhUrlbM']
];

function install() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'syncDocs')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('syncDocs').timeBased().everyHours(1).create();
  syncDocs();
}

function syncDocs() {
  const problems = [];
  DOCS.forEach(([name, file, id]) => {
    try {
      console.log(name + ': ' + syncOne(file, id));
    } catch (e) {
      problems.push(name + ': ' + e.message);
    }
  });
  // A failed run is listed in the project and reported to the owner by Google.
  if (problems.length) throw new Error(problems.join(' | '));
}

function syncOne(file, id) {
  // Fetch and check first, so a bad download never empties a Doc.
  const r = UrlFetchApp.fetch(LIVE + file + '?t=' + Date.now(), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('live file returned ' + r.getResponseCode());
  const text = r.getContentText('UTF-8')
    .replace(/\r\n/g, '\n')
    .replace(/^---\n[\s\S]*?\n---\n/, '')
    .trim();
  if (text.length < 500 || !/\nRevision: `\w+`$/.test(text)) throw new Error('live file looks incomplete');

  const doc = DocumentApp.openById(id);
  const body = doc.getBody();
  const state = body.getText().trim() === text ? 'up to date' : 'updated';
  if (state === 'updated') body.setText(text);
  doc.saveAndClose();
  return state + ' ' + doc.getUrl();
}
