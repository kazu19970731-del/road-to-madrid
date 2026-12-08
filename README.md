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

`You don't have access to this portal` が表示される場合は、Codex Cloud のポータルがブラウザで使用中のアカウントにアクセスを許可していません。下記の Cloudflare Pages の認証付きプレビューを利用できます。

## Cloudflare Pages の開発確認環境

Cloudflare Pages と GitHub を連携すると、作業ブランチへの変更のたびにブラウザで確認できるプレビューを作成できます。プレビュー URL は既定で公開されるため、ゲームを初めてデプロイする前に Cloudflare Access を設定します。[プレビューのアクセス制御](https://developers.cloudflare.com/pages/configuration/preview-deployments/#customize-preview-deployments-access)

| 項目 | 設定値 |
| --- | --- |
| GitHub リポジトリ | `kazu19970731-del/road-to-madrid` |
| フレームワーク | React (Vite) |
| 本番ブランチ | `main` |
| ルートディレクトリ | リポジトリのルート（既定値） |
| ビルドコマンド | `npm run build` |
| ビルド出力ディレクトリ | `dist` |
| Node.js | 24 系（ルートの `.node-version`） |

### 初回セットアップ

1. Cloudflare にログインし、**Workers & Pages → Create application → Get started / Continue to Pages → Import an existing Git repository** を開きます。GitHub の認証画面に移ったら **Only select repositories** で `road-to-madrid` を選んで連携します。[Cloudflare ダッシュボード](https://dash.cloudflare.com/?to=/:account/workers-and-pages) · [Git 連携の手順](https://developers.cloudflare.com/pages/get-started/git-integration/)
2. **Set up builds and deployments** で上の表を入力します。初回の **Save and Deploy** が必須なら、ビルドコマンドだけ一時的に `exit 1` にします。これはビルドを意図的に失敗させるコマンドです。初回のビルドは失敗と表示され、ゲームのファイルは配信されません。作成されたプロジェクトの設定を開きます。
3. **Settings → Build → Branch control** で **Enable automatic production branch deployments** をオフにし、**Preview branch** をいったん **None** にします。[ブランチごとのデプロイ設定](https://developers.cloudflare.com/pages/configuration/branch-build-controls/)
4. **Settings → General → Enable access policy** を有効にします。Cloudflare Access の **Manage** から、許可ルールを **Allow → Include → Emails** で確認担当者のメールアドレスに限定します。ログインなしで通過できるルールや、他の利用者を許可するルールがないことを確認します。[Access の許可ルール](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/)
5. アクセス制限を保存した後、ビルドコマンドを `npm run build` に戻します。**Preview branch → Custom branches** で `codex/title-screen` を追加し、本番の自動デプロイはオフのままにします。今後は確認したい作業ブランチをここに追加できます。

### 動作確認とレビュー

1. 確認対象の作業ブランチに変更をプッシュすると Cloudflare がビルドします。Cloudflare の **Deployments** または GitHub の Pull Request のチェック欄から **Preview** のリンクを開きます。
2. ログインしていない状態では認証画面が出ることを確認し、許可したアドレスでログインしてタイトル画面と「開始する」の案内を確認します。
3. GitHub の Pull Request で変更内容とビルド結果を確認し、レビュー後に `main` に取り込みます。本番デプロイは公開の承認を得てから設定します。プレビューの Access 設定は本番用のアドレスには適用されません。

この構成では `dist/` の静的ファイルを配信します。デプロイ設定は Cloudflare ダッシュボードで管理でき、追加の設定ファイルは不要です。
