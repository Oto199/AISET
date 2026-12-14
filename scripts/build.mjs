// Assemble the publishable site in dist/: the page, its script, the shared logic and the synced schedule.
import fs from 'node:fs/promises';
await fs.mkdir('dist', { recursive: true });
for (const [from, to] of [['web/index.html', 'index.html'], ['web/app.js', 'app.js'], ['web/i18n.js', 'i18n.js'], ['src/logic.js', 'logic.js'], ['data/schedule.json', 'schedule.json']]) await fs.copyFile(from, `dist/${to}`);
console.log('dist/ ready');
