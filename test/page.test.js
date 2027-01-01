// Catches a missing file or a misspelled import, which would leave the page blank.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const PUBLIC = path.join(__dirname, '../public'), JS = path.join(PUBLIC, 'js');

test('every file the page loads exists', () => {
  const html = fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8');
  const local = [...html.matchAll(/(?:src|href)="(?!https?:)([^"]+)"/g)].map(m => m[1]);
  assert.ok(local.includes('js/main.js') && local.includes('styles.css'));
  for (const f of local) assert.ok(fs.existsSync(path.join(PUBLIC, f)), f);
});

test('every import points to something that file exports', () => {
  for (const file of fs.readdirSync(JS)) {
    for (const [, names, from] of fs.readFileSync(path.join(JS, file), 'utf8').matchAll(/^import \{([^}]+)\} from '([^']+)'/gm)) {
      const target = path.join(JS, from);
      assert.ok(fs.existsSync(target), `${file} imports ${from}`);
      const source = fs.readFileSync(target, 'utf8');
      const exported = new Set([...source.matchAll(/^export (?:async )?(?:const|let|function) (.+)$/gm)].flatMap(m => [...m[1].matchAll(/(?:^|, )([A-Z_$][\w$]*)(?= =|\()/gi)].map(x => x[1])));
      for (const n of names.split(',').map(s => s.trim())) assert.ok(exported.has(n), `${file} imports ${n} from ${from}`);
    }
  }
});

test('every element the scripts look up is in the page or drawn by a script', () => {
  const scripts = fs.readdirSync(JS).map(f => fs.readFileSync(path.join(JS, f), 'utf8')).join('\n');
  const all = fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8') + scripts;
  for (const [, id] of scripts.matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(all.includes(`id="${id}"`), id);
});
