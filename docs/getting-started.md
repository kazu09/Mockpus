# 最初の API を動かす

対象バージョン **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[English](en/getting-started.md) · [ガイド](README.md)

## サンプルで接続を確認する

リポジトリ直下で Node.js 26 と npm を使います。nvm で未導入なら先に `nvm install 26.15.0` を実行します。依存関係の導入後はオフラインで実行できます。

```sh
nvm use 26.15.0
npm ci
npm run list
npm start -- --project sample-user-management
```

起動したターミナルはそのままにします。別のターミナルから次を実行すると、初期状態では200と2人分のJSONが返り、起動側に通信ログが出ます。

```sh
curl -i http://127.0.0.1:3000/users
```

`settings/users.yaml` の `GET /users` を一時的に `GET /users: empty` に置き換え、再度実行すると空配列になります。元の設定に戻し、起動側で Ctrl+C を押します。

## 自分のプロジェクトを作る

```sh
npm run create -- --project my-app
```

[API 定義](api-definition.md) の通知一覧の手順に従い、`projects/my-app/openapi.yaml` と `paths/notifications.yaml` を用意します。作成直後の空の状態では起動できません。

```sh
npm run generate -- --project my-app
```

`responses/notifications/normal.json` を次の内容に置き換えます。

```json
[{"id":1,"title":"Welcome"}]
```

```sh
npm run validate -- --project my-app
npm start -- --project my-app --port 3010
```

別のターミナルで確認します。本文に Welcome、ヘッダーに X-Total が表示されます。

```sh
curl -i http://127.0.0.1:3010/notifications
```

[モバイル接続](mobile-testing.md) · [よくある問題](troubleshooting.md)
