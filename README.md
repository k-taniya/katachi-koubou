# カタチこうぼう

小学生が、ブロック・ねんど・ことばで3Dモデルを作り、3Dプリンター用のSTLを書き出せるブラウザCADです。登録も料金もいりません。

**ひらく → https://k-taniya.github.io/katachi-koubou/**

- パソコン・タブレット・スマホのブラウザで動きます（画面のタッチは自動で見分けます）。グラフィックボードはいりません。
- 書き出したSTLは、Bambu Studio などのスライサーでそのまま開けます。大きさの基準は Bambu Lab A1 mini（180×180×180mm）です。
- 作品は、使っている人のブラウザの中にだけ保存されます。アプリのサーバー・使い方の記録・広告はありません。

## AI のつなぎ方（どれも、使う人ご自身のアカウント）

| 方法 | つなぎ方 |
|---|---|
| この画面のまま | 「AI を つなぐ」から OpenRouter に1回ログイン（18歳以上。無料のAIあり） |
| いつものAIアプリ | ChatGPT・Claude・Gemini・Copilot に、たのむ文をコピーして渡し、返事を読みこむ |
| AIエージェント | [llms.txt](https://k-taniya.github.io/katachi-koubou/llms.txt) を読ませると、作品が開くリンクを作れる。ページ内の道具は `window.katachi` と WebMCP |

AIのアカウントには年齢の決まりがあります。大人のアカウントで、となりで使ってください。

## このリポジトリ

公開用に組み立てた後のファイルだけを置いています。使っている部品のライセンスは [THIRD_PARTY_LICENSES.txt](THIRD_PARTY_LICENSES.txt) にあります。

Bambu Lab・Anthropic・OpenAI・Google・Microsoft・OpenRouter の公式アプリではありません。
