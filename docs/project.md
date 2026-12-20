# プロジェクト管理

対象バージョン **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[English](en/project.md) · [ガイド](README.md)

`npm run create -- --project my-app` で `projects/my-app/` を作成します。名前は半角英数字、ハイフン、下線を使います。既存ディレクトリは上書きしません。

| 場所 | 役割 |
|---|---|
| `config.yaml` | 起動・ログ・シナリオ設定 |
| `openapi.yaml` | 全パスの入口。初期値は `paths: {}` |
| `paths/` | 自分で追加するパス別の YAML |
| `responses/` | 実際に送信する本文 |
| `settings/` | 生成後に編集する応答の選択と遅延 |
| `settings.schema.json` | generate 時に作る補完データ。直接編集は不要 |
| `scenarios/` | 必要な場合に追加する一括設定 |

[最初の API](getting-started.md) を追加してから起動します。パス削除時は古い設定とシナリオの参照も確認し、不要な項目を整理してから再生成します。

## 複数のアプリで使う

別々のターミナルで起動します。

```sh
npm start -- --project sample-shopping --port 3001
npm start -- --project sample-social --port 3002
```

同じプロジェクトを別ポートで起動してもファイルは共通です。個別管理には別名のプロジェクトを使います。チームで共有する際は定義と架空のデータだけを共有し、`logs/`、`.certs/`、リポジトリ直下の `.runtime/` は除外します。

## 非公開リポジトリでの管理

非公開のコピーを管理したい場合は空の非公開リポジトリを用意します。origin があり upstream がない新しいクローンで、PRIVATE_REPOSITORY_URL を宛先の URL に置き換えます。送信前に履歴と宛先を確認してください。

```sh
git remote rename origin upstream
git remote add origin PRIVATE_REPOSITORY_URL
git remote -v
git push -u origin main
```
