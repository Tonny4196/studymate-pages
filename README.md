# studymate-pages

アプリ「studymate - 仲間と続ける学習記録」の公開のページ（GitHub Pages）。静的な HTML だけで、ビルドはない。

| ページ | URL | ファイル |
|---|---|---|
| サポート（トップもここへ移る） | https://tonny4196.github.io/studymate-pages/support/ | `support/index.html` |
| 利用規約 | https://tonny4196.github.io/studymate-pages/terms/ | `terms/index.html` |
| プライバシーポリシー | https://tonny4196.github.io/studymate-pages/privacy-policy/ | `privacy-policy/index.html` |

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

## 直すとき

- HTML を直接直す。文を変えたら「最終更新日」も変える。
- プライバシーポリシー・利用規約の大事な変更は、アプリの中かサポートのページでお知らせする（それぞれの文に書いてある）。
