# 通信ログの読み方

対象バージョン **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[English](en/logging.md) · [ガイド](README.md)

起動したターミナルにログが出ます。別のターミナルで curl を実行します。

```sh
npm start -- --project sample-user-management --verbose
```

```sh
curl -i 'http://localhost:3000/users/42?page=2'
```

`minimal` はメソッド、パス、結果、所要時間を表示します。`normal` はパターン、設定した遅延、本文サイズ、接続元も表示します。`verbose` では Path Parameters に id、Query Parameters に page が表示され、ヘッダーや本文も確認できます。`aborted` は送信完了前の切断です。

## 保存と検索

`config.yaml` の既存の log に `save: true` を設定して再起動します。初回通信からプロジェクト内の `logs/requests.jsonl` に1件1行で追記します。

```sh
npm run logs -- --project sample-user-management --method GET --status 200 --search /users
npm run logs -- --project sample-user-management --status aborted
```

指定した条件すべてに合う保存済みの行だけを表示します。自動削除はありません。不要になったら保存を無効にして再起動し、保存ファイルを整理します。

Authorization、Cookie、password、token、email などのキーを伏せます。`mask: [pin, address]` で追加する名前は大文字小文字を無視して完全一致します。パス、IP、自由記述は残り得ます。架空のデータだけを使ってください。
