// Catches a missing file or a misspelled import, which would leave the page blank.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const PUBLIC = path.join(__dirname, '../public'), JS = path.join(PUBLIC, 'js');

test('every file and page that the pages point to exists', () => {
  const pages = fs.readdirSync(PUBLIC).filter(f => f.endsWith('.html'));
  assert.deepEqual(pages.sort(), ['404.html', 'about.html', 'contact.html', 'index.html', 'privacy.html']);
  for (const page of pages) {
    const local = [...fs.readFileSync(path.join(PUBLIC, page), 'utf8').matchAll(/(?:src|href)="(?!https?:)([^"]+)"/g)].map(m => m[1]);
    assert.ok(local.some(f => f.endsWith('styles.css')));
    for (const f of local) assert.ok(fs.existsSync(path.join(PUBLIC, f === '/' ? 'index.html' : path.extname(f) ? f : f + '.html')), page + ' points to ' + f);
  }
});

test('the link preview uses one web address and a real picture', () => {
  const html = fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8'), site = html.match(/rel="canonical" href="([^"]+)"/)[1];
  assert.ok(html.includes(`og:url" content="${site}"`) && html.includes(`og:image" content="${site}preview.png"`));
  const png = fs.readFileSync(path.join(PUBLIC, 'preview.png'));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
});

test('Cloudflare sends the same security headers as the Node server', () => {
  const sent = Object.fromEntries([...fs.readFileSync(path.join(PUBLIC, '_headers'), 'utf8').matchAll(/^ {2}([\w-]+): (.+?)\r?$/gm)].map(m => [m[1], m[2]]));
  assert.deepEqual(sent, require('../server/config').SECURITY_HEADERS);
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
