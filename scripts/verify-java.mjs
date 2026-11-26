// Compiles and runs every ```java ... run``` block in src/content and compares the output
// with the ```output block that directly follows it (if any).
// Usage: npm run verify:java   (needs a JDK 21+ with the `java` launcher on PATH)
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';

const root = new URL('../src/content', import.meta.url).pathname;
const files = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith('.md') && files.push(p); } })(root);

const work = join(tmpdir(), 'prep-java-verify');
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });

const re = /^(`{3,})java([^\n]*)\n([\s\S]*?)\n\1[ \t]*\n(?:\s*\n)?(?:(`{3,})output[^\n]*\n([\s\S]*?)\n\4[ \t]*$)?/gm;
let total = 0, failed = 0;
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  let n = 0;
  for (const m of text.matchAll(re)) {
    if (!/(^|\s)run(\s|$)/.test(m[2] ?? '')) continue;
    const code = m[3];
    const cls = /public\s+(?:final\s+)?class\s+(\w+)/.exec(code)?.[1] ?? /(?:^|\n)(?:final\s+)?class\s+(\w+)[^{]*\{[\s\S]*?static\s+void\s+main/.exec(code)?.[1];
    total++; n++;
    const label = `${file.replace(root + '/', '')} #${n}`;
    if (!cls) { console.log(`FAIL ${label}: no class with main found`); failed++; continue; }
    const dir = join(work, `${total}`);
    mkdirSync(dir);
    writeFileSync(join(dir, `${cls}.java`), code);
    const r = spawnSync('java', [`${cls}.java`], { cwd: dir, encoding: 'utf8', timeout: 30000 });
    const out = (r.stdout ?? '').trim().replace(/\r/g, '');
    if (r.status !== 0) { console.log(`FAIL ${label}: exit ${r.status}\n${(r.stderr ?? '').split('\n').filter((l) => !l.startsWith('Picked up')).slice(0, 8).join('\n')}`); failed++; continue; }
    if (m[5] !== undefined && out !== m[5].trim()) { console.log(`FAIL ${label}: output differs\n--- expected\n${m[5].trim()}\n--- actual\n${out}`); failed++; continue; }
    console.log(`ok   ${label}${m[5] === undefined ? ' (no expected output)' : ''}`);
  }
}
console.log(`\n${total - failed}/${total} runnable Java blocks verified.`);
process.exit(failed ? 1 : 0);
