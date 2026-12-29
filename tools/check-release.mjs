// 公開（main に入れる）の前の確かめ。main に入ると、GitHub Pages がそのまま公開するので、書きかけのものを止める。
//   node tools/check-release.mjs
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

// 本番の Supabase の URL。アプリと公開のページに入る、公開の値。ほかの環境の値を本番に入れたら落とす
const PRODUCTION_URL = 'https://bbmslumqihxejikzbudq.supabase.co';
const PAGES_HOST = 'tonny4196.github.io';
const CONFIG = 'assets/config.js';
// 最終更新日が要るページ
const DATED_PAGES = ['terms/index.html', 'privacy-policy/index.html'];

const root = fileURLToPath(new URL('..', import.meta.url));
const problems = [];
const lineOf = (text, index) => text.slice(0, index).split('\n').length;

const files = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep).join('/'))
  .filter((file) => file !== '.git' && !/(^|\/)(\.git|node_modules)\//.test(file));
const read = (file) => readFileSync(join(root, file), 'utf8');

// 1. 秘密の値が、どのファイルにもない（説明の「sb_secret_…」のように、値の付かないものはよい）
for (const file of files) {
  const text = read(file);
  for (const match of text.matchAll(/sb_secret_[A-Za-z0-9]|-----BEGIN [A-Z ]*PRIVATE KEY-----|\beyJ[\w-]{10,}\.eyJ[\w-]{10,}/g)) {
    problems.push(`${file}:${lineOf(text, match.index)} 秘密の値かもしれない文字がある（${match[0].slice(0, 10)}…）`);
  }
}

// 2. 書きかけの印（class="todo"）が残っていない。最終更新日に、日付が入っている
const pages = files.filter((file) => file.endsWith('.html'));
const isDate = (y, m, d) => {
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
};
for (const file of pages) {
  const html = read(file);
  for (const match of html.matchAll(/<[a-z][^>]*?\sclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi)) {
    const names = (match[1] ?? match[2] ?? match[3]).split(/\s+/);
    if (names.includes('todo')) problems.push(`${file}:${lineOf(html, match.index)} 書きかけの印（class="todo"）が残っている`);
  }
  const dates = [...html.matchAll(/最終更新日/g)];
  if (DATED_PAGES.includes(file) && dates.length === 0) problems.push(`${file} 最終更新日がない`);
  for (const match of dates) {
    const found = /^最終更新日：(\d{4})年(\d{1,2})月(\d{1,2})日</.exec(html.slice(match.index));
    if (!found || !isDate(+found[1], +found[2], +found[3])) {
      problems.push(`${file}:${lineOf(html, match.index)} 最終更新日が「2026年1月2日」の形の日付でない`);
    }
  }
}
for (const file of DATED_PAGES) if (!pages.includes(file)) problems.push(`${file} がない`);

// 3. 公開のページで開いたときの、つなぎ先。config.js は「AI とつなぐ」のページと一緒に入るので、それまでは飛ばす
if (existsSync(join(root, CONFIG))) {
  const window = { location: { hostname: PAGES_HOST, search: '' }, sessionStorage: { getItem: () => null, setItem() {} } };
  vm.runInNewContext(read(CONFIG), { window, URLSearchParams });
  const config = window.STUDYMATE_CONFIG;
  if (!config.ready) {
    problems.push(`${CONFIG} production の supabaseUrl か publishableKey が空`);
  } else {
    if (config.supabaseUrl !== PRODUCTION_URL) problems.push(`${CONFIG} production の supabaseUrl が、本番の URL でない`);
    const key = /^sb_publishable_([\w-]{20,})$/.exec(config.publishableKey);
    if (!key || new Set(key[1]).size < 10) {
      problems.push(`${CONFIG} production の publishableKey が、公開用のキー（sb_publishable_…）の形でない`);
    }
    // 手元の Supabase のキー（Supabase CLI の決まった値）
    if (config.publishableKey === 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH') {
      problems.push(`${CONFIG} production の publishableKey が、手元のもの`);
    }
  }
  if (config.devLogin) problems.push(`${CONFIG} production の devLogin が true（試験用のログインが公開される）`);
  // 同意のページが「知っている相手」と出す戻り先
  for (const uri of config.knownClients.flatMap((client) => client.redirectUris)) {
    const url = URL.canParse(uri) ? new URL(uri) : null;
    if (!url || url.protocol !== 'https:' || /^(localhost|\[.*\]|[\d.]+)$/.test(url.hostname)) {
      problems.push(`${CONFIG} KNOWN_CLIENTS の戻り先が、公開の https の URL でない（${uri}）`);
    }
  }
} else if (pages.some((file) => read(file).includes(CONFIG))) {
  problems.push(`${CONFIG} がないのに、ページが読んでいる`);
} else {
  console.log(`${CONFIG} がないので、つなぎ先の確かめは飛ばした`);
}

if (problems.length) {
  console.error('まだ公開できません。\n' + problems.map((problem) => '- ' + problem).join('\n'));
  process.exit(1);
}
console.log('公開の前の確かめ：問題なし');
