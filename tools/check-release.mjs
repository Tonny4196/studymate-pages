// 公開（main に入れる）の前の確かめ。main に入ると、GitHub Pages がそのまま公開するので、書きかけのものを止める。
//   node tools/check-release.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = fileURLToPath(new URL('..', import.meta.url));
const problems = [];

// 1. 黄色の印（<mark class="todo">）が残っていない
for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith('.html')) continue;
  const path = join(entry.parentPath, entry.name);
  readFileSync(path, 'utf8').split('\n').forEach((line, i) => {
    if (/class\s*=\s*["']?[^"'>]*\btodo\b/.test(line)) {
      problems.push(`${relative(root, path)}:${i + 1} 書きかけの印（class="todo"）が残っている`);
    }
  });
}

// 2. 公開のページ（tonny4196.github.io）で開いたときの、つなぎ先が入っている
const source = readFileSync(join(root, 'assets/config.js'), 'utf8');
const configAt = (hostname) => {
  const window = { location: { hostname, search: '' }, sessionStorage: { getItem: () => null, setItem() {} } };
  vm.runInNewContext(source, { window, URLSearchParams });
  return window.STUDYMATE_CONFIG;
};
const production = configAt('tonny4196.github.io');
const local = configAt('127.0.0.1');
if (!production.ready) {
  problems.push('assets/config.js production の supabaseUrl か publishableKey が空');
} else {
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(production.supabaseUrl)) {
    problems.push('assets/config.js production の supabaseUrl が https://<ref>.supabase.co の形でない');
  }
  if (!production.publishableKey.startsWith('sb_publishable_')) {
    problems.push('assets/config.js production の publishableKey が公開用のキー（sb_publishable_…）でない');
  }
  if (production.publishableKey === local.publishableKey) {
    problems.push('assets/config.js production の publishableKey が手元のもの');
  }
}
if (production.devLogin) problems.push('assets/config.js production の devLogin が true（試験用のログインが公開される）');

if (problems.length) {
  console.error('まだ公開できません。\n' + problems.map((p) => '- ' + p).join('\n'));
  process.exit(1);
}
console.log('公開の前の確かめ：問題なし');
