# Mockpus

対象バージョン **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[日本語ガイド](docs/README.md) · [English guide](docs/en/README.md) · [AIプロンプト](docs/ai-guide.md) · [AI prompts](docs/en/ai-guide.md)

モバイルアプリから呼び出せるローカルのモックAPIサーバーです。OpenAPI 3.1 の定義からHTTPのルートを登録します。設定を保存すると、アプリの再ビルドやモックサーバーの再起動なしで次のリクエストから返却内容を切り替えられます。

## 最初の5分

Node.js 26 と npm を使用します。依存パッケージの導入後はオフラインで実行できます。

```sh
nvm use 26.15.0
npm ci
npm run list
npm run validate
npm start -- --project sample-user-management
```

初回だけ、指定のNode.jsがなければ `nvm install 26.15.0` を実行します。別のターミナルで次を試してください。

```sh
curl -i http://127.0.0.1:3000/users
curl -i http://127.0.0.1:3000/families
curl -i -X POST http://127.0.0.1:3000/users
curl -i -X DELETE http://127.0.0.1:3000/users/1
```

同梱のユーザー管理プロジェクトでは順に **200 ユーザー2件・500 エラー・201 作成成功・204 本文なし** を返します。GET /families の500は意図したテストデータです。ツール内部の読込エラーには `X-Mock-Error: true` が付きます。

### 画面の状態を変える

[settings/users.yaml](projects/sample-user-management/settings/users.yaml) の `GET /users` だけを次のように変更し、再度リクエストします。

```yaml
GET /users:
  status: 200
  pattern: normal
  delay: 1500
```

1.5秒後にユーザー2件が返ります。同じキーの値を置き換えるだけで、以下も試せます。

| 確認したい状態 | 設定例 |
|---|---|
| データなし | `GET /users: empty` |
| 認証切れ | `GET /users: 401` |
| ローディング表示 | `GET /users: { pattern: normal, delay: 3000 }` |
| 2回失敗後に成功 | `GET /users: { sequence: [500, 500, normal] }` |
| デコード失敗 | [settings/users-id.yaml](projects/sample-user-management/settings/users-id.yaml) で `GET /users/{id}: wrongType` |

一覧の返却データは [responses/users/get/normal.json](projects/sample-user-management/responses/users/get/normal.json)、詳細は [responses/users-id/get/normal.json](projects/sample-user-management/responses/users-id/get/normal.json) で編集できます。

エラーは各プロジェクトの `paths/*.yaml` で操作ごとに定義し、本文は `responses/` の各操作用JSONで編集します。設定ファイルのコメントに選択肢を表示します。VS CodeのYAML拡張など、YAML Language Server対応エディタでは先頭のスキーマ指定で入力補完を利用できます。新しいAPIを追加したら `npm run generate -- --project sample-user-management` で設定と補完データを更新します。

## サンプル

| プロジェクト | ポート | 主な機能 | config.yaml の scenario を demo にした場合 |
|---|---:|---|---|
| [sample-user-management](projects/sample-user-management) | 3000 | ユーザー、家族、作成・更新・削除 | 一覧を2回失敗させてから成功、家族一覧を遅延 |
| [sample-shopping](projects/sample-shopping) | 3001 | ログイン、商品、カート、注文 | 在庫切れと注文失敗 |
| [sample-social](projects/sample-social) | 3002 | プロフィール、投稿、コメント、フォロワー | 100件の投稿、空のコメント |

各プロジェクトは別ターミナルで同時に起動できます。`scenario: maintenance` で全操作を503に、`scenario: null` で個別設定に戻せます。

## 操作コマンド

```sh
npm run dev -- --project sample-shopping
npm start -- --project sample-social --port 8080 --verbose
npm run status
npm run restart -- --port 8080
npm run stop -- --project sample-shopping
npm run stop -- --port 8080
npm run stop:all
```

- 起動はフォアグラウンドです。Ctrl+Cでも終了できます。`dev` は src/ のTypeScript変更も監視します。起動に失敗した場合、devは修正を待ちます。
- ポートは引数、config.yaml、3000の順で決まります。同一プロジェクトを複数起動した場合はポートで指定します。別々の設定を使う場合はプロジェクトを複製してください。
- `restart` は稼働中のプロセスで元の起動引数を維持して定義を再読込します。手元の起動ターミナルで再起動結果を確認してください。ソース変更を反映するには dev または停止後の再起動を使います。
- 停止時は処理中の通信を最長3秒待ちます。この作業ディレクトリの .runtime/ とPC内専用の管理ポートでプロセスを確認し、PIDの直接指定は行いません。異常終了で残った記録は一覧から除外されます。

## 実機とログ

通常はPC内限定です。iOS Simulatorは `http://localhost:3000`、Android Emulatorは `http://10.0.2.2:3000` を指定します。実機には次のように起動して表示されるPCのLANアドレスを使います。

```sh
npm start -- --project sample-user-management --lan --verbose
```

`--lan` は全IPv4インターフェースに認証なしで公開します。信頼できるネットワークと架空のデータだけで使用してください。OSやアプリ側でローカル通信・HTTPの許可が必要な場合があります。

ログはターミナルに出力します。minimal はステータスと所要時間、normal はパターン・遅延・本文サイズ・接続元も、verbose はヘッダー・パラメーター・本文も表示します。認証ヘッダーやパスワードなどを項目名でマスクします。URLのパスや任意の文字列に含まれる秘密情報は隠せないため、架空のデータだけを使ってください。

## モバイルの通信テスト

```sh
npm start -- --project sample-social --scenario mobile --verbose
```

起動後に [API仕様書](http://127.0.0.1:3002/__docs) を開くと、Swagger UIで動作中のプロジェクトの定義を確認できます。通信の切断、不正なJSON、ランダム遅延、画像送受信、条件分岐、ログ保存と検索、HTTPSの手順は [モバイル通信テストガイド](docs/mobile-testing.md) にまとめています。

## プロジェクトを追加する

```sh
npm run create -- --project my-app
```

`create` は `config.yaml` と `openapi.yaml`、空の `paths/`、`responses/`、`settings/` を作成します。

[API追加の手順](docs/api-definition.md#api追加の例) に沿って `openapi.yaml` にパスを登録し、対応する YAML を `paths/` に作成します。[用途別のAIプロンプト](docs/ai-guide.md) も利用できます。

```sh
npm run generate -- --project my-app
```

`generate` は定義に応じて不足するレスポンスJSONを作成し、設定YAMLと補完用スキーマを生成します。作成されたJSONに返したいデータを記入してから、検証・起動します。

```sh
npm run validate -- --project my-app
npm start -- --project my-app --port 3010
```

定義ガイドの通知一覧を追加した場合は、別ターミナルで `curl -i http://127.0.0.1:3010/notifications` を実行します。

## ツール本体の開発

[コードの構成と処理の流れ](docs/architecture.md) に、変更内容ごとの参照先をまとめています。CLI の入口は `src/index.ts`、開発用のファイル監視は `scripts/dev.ts` です。

## テスト

```sh
npm run check
npm run validate
npm test
```

HTTPSテストと証明書生成には `openssl req -addext` が使えるOpenSSLが必要です。HTTPとCLIのテストは127.0.0.1の一時ポートを使います。ポートを使わないテストは `npm run test:core` です。

## 非公開リポジトリでの管理

空の非公開リポジトリを用意し、下記のURLを置き換えます。送信前に履歴と宛先を確認してください。設定はプロジェクトごとにGitで共有し、.runtime/ は共有しません。

```sh
git remote rename origin upstream
git remote add origin <非公開リポジトリのURL>
git remote -v
git push -u origin main
```
