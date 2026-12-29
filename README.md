# studymate-pages

アプリ「studymate - 仲間と続ける学習記録」の公開のページ（GitHub Pages）。静的な HTML だけで、ビルドはない。

| ページ | URL | ファイル |
|---|---|---|
| サポート（トップもここへ移る） | https://tonny4196.github.io/studymate-pages/support/ | `support/index.html` |
| 利用規約 | https://tonny4196.github.io/studymate-pages/terms/ | `terms/index.html` |
| プライバシーポリシー | https://tonny4196.github.io/studymate-pages/privacy-policy/ | `privacy-policy/index.html` |
| AI とつなぐ（説明） | https://tonny4196.github.io/studymate-pages/ai/ | `ai/index.html` |
| 連携の管理（つないだ AI を見る・切る） | https://tonny4196.github.io/studymate-pages/ai/connections/ | `ai/connections/index.html` |
| 同意のページ（AI がつなぐときに開く） | https://tonny4196.github.io/studymate-pages/oauth/consent?authorization_id=… | `oauth/consent/index.html` |

- アプリ（`LegalPage.swift`）は `…/studymate-pages/terms` のように、最後の `/` なしで開く。GitHub Pages は、フォルダの名前の URL を `/` 付きの URL に移す（はず。公開したら下の「公開のしかた」の3で確かめる）。
- 見た目は `style.css`。端末の明るい・暗い表示に合わせる。
- `.nojekyll` は、GitHub Pages に Jekyll を使わせないためのもの。

## 公開と、法律の専門家の確かめ

- 3つのページは、このまま公開できる（最終更新日は 2026年12月12日）。
- 審査の前に公開する。法律の専門家に確かめるのは、そのあと（2026-12-12 ユーザーの判断）。確かめて直したら、「最終更新日」を変える。
- 確かめることの一覧は、store の係の `checklist.md` の「法律の専門家に確かめること」にある（このリポジトリの外）。

## 公開のしかた

1. GitHub に公開のリポジトリ `Tonny4196/studymate-pages` を作り、`main` をプッシュする。
2. Settings › Pages › Build and deployment で、Source を「Deploy from a branch」、Branch を `main` の `/ (root)` にする。
3. 3つの URL と、`/` なしの URL（例 `…/studymate-pages/terms`）が開くことを確かめる。

## 公開の前の確かめ（CI）

`main` に入ると、そのまま公開される。`tools/check-release.mjs` が、次のどれかがあると落ちる。CI（`check-release`）が、`main` への PR と `main` へのプッシュで流す。

- 書きかけの印（`class="todo"`）が残っている。規約・プライバシーポリシーの最終更新日が、日付になっていない。
- `assets/config.js` の `production` が空、または本番の値でない（URL はスクリプトに書いた本番のものと比べる）。試験用のログインが出る。`KNOWN_CLIENTS` に、公開の https でない戻り先がある。
- どこかのファイルに、秘密の値（`sb_secret_…` など）らしいものがある。

AI とつなぐ（STM-0030）の PR は、公開の用意ができるまで落ちたままでよい。

## 直すとき

- HTML を直接直す。文を変えたら「最終更新日」も変える。
- プライバシーポリシー・利用規約の大事な変更は、アプリの中かサポートのページでお知らせする（それぞれの文に書いてある）。

## AI とつなぐ（STM-0030）

AI（Claude などの MCP クライアント）が studymate につなぐときに、利用者が通るページ。サーバーは studymate-supabase の README「AI とつなぐ」、設計は studymate-docs の `tickets/STM-0030/design.md`。

- 同意のページは、Supabase Auth の OAuth サーバーが「Site URL ＋ `/oauth/consent`?authorization_id=…」で開く。だから、Supabase の Site URL は `https://tonny4196.github.io/studymate-pages`（最後の `/` なし）にする。
- スクリプトは `assets/`。ビルドはない。
  - `config.js`：Supabase の URL と公開用のキー、知っている相手の戻り先の一覧。**入れてよいのは公開用の値だけ**（`sb_publishable_…`）。service_role・`sb_secret_…`・クライアントの秘密の値は入れない。
  - `ai.js`（共通）・`consent.js`（同意）・`connections.js`（連携の管理）・`ai-page.js`（説明）。
  - `supabase-js-2.121.0.js`：npm の `@supabase/supabase-js@2.121.0` の `dist/umd/supabase.js` をそのまま置いたもの（sha256 `4ec3b7e87b1e41c3b11e62ff3a5a066bb8f35cc18a9f06ea97e03ed58952b782`）。外の CDN から読まない。上げるときは、同じ手順で置き換えて、HTML の `<script>` の名前を変える。
- どの環境につなぐかは、ページを開いた場所で決まる（`config.js` の `pickEnv`）。`tonny4196.github.io` は本番、`127.0.0.1`・`localhost` は手元（`?env=staging` を付けると staging）。URL の引数で本番の向き先は変えられない。
- **本番と staging の値は、まだ空**。空のあいだ、ページは「準備中」を出す（main に入っても、つなげない）。本番に出すときに、`config.js` の `production` に URL と公開用のキーを入れる。
- 同意のページが守ること（設計の要件）：
  - AI の名前だけでなく、戻り先の URL を大きく見せる。名前は相手が自由に付けられるため。
  - 戻り先が `config.js` の `KNOWN_CLIENTS` に完全に一致しないときは、注意の文を出し、チェックを入れるまで「許可する」を押せない。
  - **前に許可した相手でも、戻り先を確かめる。** サーバーは、前の許可を「利用者とクライアント」だけで探し、戻り先を見ずに code を出す。クライアントは戻り先をいくつも登録できるので、code と state を除いた戻り先が `KNOWN_CLIENTS` に完全に一致するときだけ進み、ほかは移らずに止める（連携の管理で切って、つなぎ直してもらう）。
  - 許可の中身は、アカウントを確かめて「続ける」を押したあとに読む。読んだ時点で、許可がそのアカウントに結びつき、前に許可した相手なら許可まで進むため。
  - 許可・拒否が済んだら、このタブのログインを消してから移る。返事を待つあいだは、チェックも含めて何も押せない。
  - サーバーの返事を受け取れなかったときは、期限切れと言わない。「許可する」は届いているかもしれないので、連携の管理へ案内する。
  - 匿名のアカウントには「許可する」を出さない（許可の中身も読まない）。
  - ほかのサイトの枠（iframe）の中では動かない。
  - 相手が付けた名前は、文字として出す（HTML として入れない）。
- `KNOWN_CLIENTS` に足すのは、実物につないで戻り先を自分の目で確かめたものだけ。
- ログインは、ブラウザのタブの中（sessionStorage）だけに置く。sessionStorage は、同じオリジン（`tonny4196.github.io`）のほかの Pages からも読める。**このアカウントで、ほかの GitHub Pages を公開しない。**
- 通信してよい相手（CSP の `connect-src`）は、`ai.js` が、開いた環境の Supabase だけに絞る。HTML の CSP は、手元と staging でも動くように広い。

### 手元で確かめる

```sh
# 1. studymate-supabase で supabase start（Site URL は http://127.0.0.1:3000。config.jsonc のまま）
# 2. このフォルダを 3000 番で出す
python3 -m http.server 3000 --bind 127.0.0.1
# 3. studymate-supabase の README「AI とつなぐ › 手元で動かす」の 1 と 3 で、クライアントを登録して許可を始める。
#    3 の転送先（http://127.0.0.1:3000/oauth/consent?authorization_id=…）をブラウザで開く
# 4.「試験用のログイン」（手元だけに出る）でログインし、「続ける」を押して、許可する。戻り先の URL に付いた code を、README の 5 でトークンに替える
# 5. http://127.0.0.1:3000/ai/connections/ で連携を切る
```

- Apple・Google のボタンは、手元では、Supabase に Web 向けのログインを設定していないと動かない。
