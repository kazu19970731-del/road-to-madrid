# ROAD TO MADRID（仮称）

まいにちマドリディスタが運営する、サッカー選手人生シミュレーションです。現在はタイトル画面のみで、開始ボタンを押すと開発中の案内が表示されます。

## Codex Cloud で開く

1. Codex Cloud で [GitHub リポジトリ](https://github.com/kazu19970731-del/road-to-madrid)を開き、確認したいブランチを作業対象にします。
2. クラウドのターミナルでリポジトリのディレクトリを開きます。Node.js 24 系と npm を使います。バージョンは `node -v` と `npm -v` で確認できます。
3. 次のコマンドをクラウド上で実行します。手元の Mac に開発ツールをインストールする必要はありません。

| コマンド | 何をするか |
| --- | --- |
| `npm ci` | ロックファイルに記録されたバージョンの依存パッケージをインストールします。 |
| `npm run dev -- --host 0.0.0.0 --port 3000 --strictPort` | 開発用サーバーを開き、編集をブラウザに反映します。 |
| `npm run typecheck` | TypeScript の型エラーを確認します。 |
| `npm run build` | 型を検査し、配信用の静的ファイルを `dist/` に出力します。 |
| `npm run preview -- --host 0.0.0.0 --port 3000 --strictPort` | ビルド後の `dist/` をクラウド上で配信して確認します。 |

開発用サーバーとビルド確認用サーバーは同じポートを使います。切り替える場合は、実行中のコマンドを `Ctrl+C` で止めてください。Codex Cloud の HTTP プレビューでポート 3000 のリンクを開き、タイトル表示と「開始する」の案内を確認します。スマートフォン、またはブラウザの開発者ツールのモバイル表示でも確認できます。

プレビューで Vite の `Blocked request` が表示された場合は、サーバーを止め、次のコマンドで起動し直します。`プレビューのホスト名` はリンクの `https://` と末尾の `/` を除いた部分に置き換えてください。ビルド確認時は `dev` を `preview` に置き換えます。

```sh
__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS='プレビューのホスト名' npm run dev -- --host 0.0.0.0 --port 3000 --strictPort
```

## 将来の Cloudflare Pages 設定

公開するときは Cloudflare Pages の Git 連携でこのリポジトリを選び、以下を設定します。

| 項目 | 設定値 |
| --- | --- |
| 本番ブランチ | `main` |
| ルートディレクトリ | リポジトリのルート（既定値） |
| ビルドコマンド | `npm run build` |
| ビルド出力ディレクトリ | `dist` |
| Node.js | 24 系（ルートの `.node-version`） |

React・TypeScript・Vite で生成した静的ファイルを配信します。バックエンド、データベース、外部 AI API は使いません。
