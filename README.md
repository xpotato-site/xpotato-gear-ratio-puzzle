# 歯車比パズル

入力・出力の歯数と、間に歯車を置くかを選び、目標の速さと向きに合わせます。速さは「出力が入力の何倍か」で表示します。

1. `dist/gear-ratio-puzzle/index.html` をブラウザーで開きます。ブラウザーがローカルスクリプトを制限する場合は、`python -m http.server 8000 --bind 127.0.0.1 --directory dist` を実行して http://127.0.0.1:8000/gear-ratio-puzzle/ を開いてください。
2. 「判定する」を押すと、速さと向きのどちらが合っているかが分かります。何度でも解き直せます。

単一平面・同じモジュールの外歯車を扱う教材用の模式図です。加工寸法や干渉の確認には使えません。選んだ歯数・クリア状況を保存または送信しません。この作業ではプレイサイトを配備していません。

## ソースから検証する

~~~sh
node src/gear-ratio-puzzle/build.cjs
node src/gear-ratio-puzzle/build.cjs --check
node --test tests/gear-ratio-puzzle/model.test.cjs tests/gear-ratio-puzzle/diagram.test.cjs tests/gear-ratio-puzzle/package.test.cjs
~~~

詳しくは[設計記録](docs/adr/gear-ratio-puzzle.md)を参照してください。
