# ひろばのサーバー（Cloudflare の無料プランで動きます）

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/k-taniya/katachi-koubou/tree/main/server)

1. 上のボタンを押し、Cloudflare と GitHub にログインします（Cloudflare は無料登録。カードは不要の Workers Free のままで使います）。
2. `ADMIN_KEY` に、管理画面の合言葉（16文字以上・ほかで使っていない物）を入れて、Deploy を押します。データベース（D1）は自動で作られます。
3. できた住所（`https://〇〇.workers.dev`）を、アプリの `config.json` の `api` に書きます。

| 使う物 | 住所 |
|---|---|
| 管理画面（作品の確認・とりさげ・まるごと控え） | `https://〇〇.workers.dev/admin` |

- **費用**：Workers Free のまま使えば0円です。1日の上限（10万リクエスト、D1 の書きこみ10万行など）をこえると、課金されずに、その日は止まります。
- **重さ**：置くのは部品の一覧だけです（作品1つ 0.1〜2KB ほど、ねんどは最大24KB）。STLも画像も置きません。
- **個人情報**：名前・メール・IPアドレスは保存しません。利用者は、自動で決まるあだ名と、ブラウザの中の合言葉で見分けます。
- **見はり**：`APPROVE` が `"1"` の間は、管理者が確認した作品だけが並びます。`"0"` にすると、すぐに並びます。ちがう2人から知らせがあった作品は、自動で下がります。
- **引っこし**：管理画面の「まるごと控えを保存」で、全データを JSON で取り出せます。
- **できないこと**：採点は利用者のAIが利用者のブラウザの中で行うので、点数の改ざんを完全には防げません。1日の回数の上限で、影響を小さくしています。
