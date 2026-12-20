# API 定義を作る

[English](en/create-api.md) · [ガイド](../docs/README.md)

対象プロジェクト、HTTPメソッドとパス、仕様書・モデル・JSONのいずれか、必要なステータスと候補名を受け取ってください。

> my-app に GET /notifications を追加。200 は normal と empty、503 は maintenance。本文は通知IDとタイトルの配列。

1. [定義ガイド](../docs/api-definition.md) と `projects/sample-user-management` を参照します。新規作成を依頼された場合のみ `npm run create -- --project <name>` を使います。
2. 既存の操作と選択値を調べ、対象プロジェクトだけを変更します。モデルから未確定のパスやエラー仕様を断定せず、不明点を提示します。
3. `openapi.yaml` にパスごとの相対参照を登録し、`paths/<group>.yaml` に同じパスのメソッドをまとめます。一意な operationId と読みやすい summary を付け、エラーも各操作の responses に書きます。
4. 外部JSONは `../responses/<group>/<pattern>.json`、複数メソッドの場合はグループの下に `get/` などを挟みます。移動が必要なら既存の本文と参照を維持します。
5. 既存設定への影響を確認し `npm run generate -- --project <name>` を実行します。設定やスキーマを手作業で複製しません。本文も依頼された場合は [レスポンス作成](create-response.md) に従い、架空の値で記入します。
6. `npm run validate -- --project <name>` を実行し、追加した操作、未記入の本文、仮定、検証結果、再起動の要否と確認用 curl を報告します。実行できない場合は未実行と明記します。
