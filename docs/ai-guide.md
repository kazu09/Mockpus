# AI にモック作成を依頼する

対象バージョン **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[English](en/ai-guide.md) · [ガイド](README.md)

用途に合うファイルを選び、リポジトリを読める AI に依頼します。チャットで使う場合はプロンプト本文と関連する定義、架空のデータを渡します。ツール本体は AI を呼び出しません。社内資料を渡す前に利用先のルールを確認してください。

| 目的 | 使うプロンプト |
|---|---|
| 仕様書やモデルからパスと応答候補を定義 | [API定義](../prompts/create-api.md) |
| 指定済みの条件でJSON本文を作成 | [レスポンス](../prompts/create-response.md) |
| 画面の打鍵で何を試すか洗い出す | [テスト観点](../prompts/create-test-patterns.md) |
| 既存の応答を組み合わせて状態を再現 | [シナリオ](../prompts/create-scenario.md) |

## 依頼文

> prompts/create-test-patterns.md に従って sample-user-management のユーザー一覧をレビューしてください。GET /users の戻り値を名前順に表示し、空なら案内文を表示します。長い表示名と取得失敗も確認したいです。今回は提案のみで、ファイルは変更しないでください。

提案から必要なケースを選び、未定義の候補はAPI定義に追加し、`generate` 後にJSONの中身を作成します。選択設定やシナリオを確認し、`validate` と実際の通信で検証します。実行できなかった手順は手元で確認します。
