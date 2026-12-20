# ツール本体のコードガイド

対象バージョン **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[English](en/architecture.md) · [ガイド](README.md)

アプリ固有のAPIは各プロジェクトに置きます。追加手順は [API定義ガイド](api-definition.md) にあります。

## 起動から応答まで

1. [index.ts](../src/index.ts) が引数を [cli/commands.ts](../src/cli/commands.ts) に渡します。`npm run dev` の場合は [scripts/dev.ts](../scripts/dev.ts) が同じ入口を起動し、`src/` の TypeScript の変更を監視します。
2. [server/server.ts](../src/server/server.ts) がプロジェクトを読み込み、HTTP または HTTPS の待ち受けと管理ポートを開始します。[openapi/loader.ts](../src/openapi/loader.ts) が API のパスと HTTP メソッドを組み合わせて操作を作ります。
3. [server/router.ts](../src/server/router.ts) が通信ログ、本文の解析、各操作、エラー処理を Express に登録します。仕様書は通信ログの前に登録しています。
4. [settings/loader.ts](../src/settings/loader.ts) が個別設定とシナリオを読み、[response/resolver.ts](../src/response/resolver.ts) が設定値を検証して各操作の応答候補を決定します。
5. [response/selector.ts](../src/response/selector.ts) がリクエストごとに設定を再確認し、順次応答や条件分岐を適用します。読込エラー時には直前の正常な設定を保持します。
6. [response/sender.ts](../src/response/sender.ts) が遅延や切断を処理し、選択した応答を送信します。外部 JSON は送信時に再読込します。

## 変更目的ごとの参照先

| 変更したいもの | 主なファイル |
|---|---|
| コマンドの引数・処理 | `src/cli/arguments.ts`、`commands.ts` |
| プロジェクトの保存場所・新規作成 | `src/config/paths.ts`、`src/project/creator.ts` |
| 設定の既定値・読み込み | `src/config/constants.ts`、`config.ts` |
| 起動時の表示・停止や再起動 | `src/server/server.ts`、`runtime.ts` |
| 応答例の解析・仕様書 | `src/openapi/parser.ts`、`swagger.ts` |
| 生成する設定 YAML・エディタ補完 | `src/settings/generator.ts`、`schema.ts` |
| リクエストの条件判定 | `src/response/conditions.ts` |
| 通信ログの取得項目 | `src/middleware/requestLogger.ts` |
| ログの整形・伏せ字・保存と検索 | `src/logger/formatter.ts`、`masking.ts`、`storage.ts` |
| HTTP エラーの共通処理 | `src/middleware/errorHandler.ts` |

## コードを追加するとき

- 1つの関数には1つの役割を持たせます。外部入力は `unknown` で受け、`src/shared/utils/validator.ts` などで検証します。
- 定数は利用範囲がファイル内ならファイル上部、機能内ならその機能の `constants.ts` に置きます。複数機能から同じ意味で使う値は定義元を1つにします。例えば設定検証と補完スキーマは `src/response/constants.ts` の遅延上限を参照します。
- 型は各機能の `types.ts` か利用箇所の近くに置きます。内部関数を含む関数や型には日本語の TSDoc で挙動や制約を記述します。
- `npm run check` は開発用スクリプトも型チェックします。`npm run test:core` はポート不要の `tests/unit/`、`npm test` はそれに加えて `tests/integration/` を実行します。共通のテストデータ作成処理は `tests/helpers/` にあります。

## バージョンの更新

本体のバージョンは `package.json` で管理します。リポジトリ直下で `npm version <新しいバージョン> --no-git-tag-version` を実行すると、ロックファイルと日英のドキュメントの対象バージョンも更新されます。手動編集後に表記だけ同期する場合は `node scripts/sync-docs-version.ts` を実行します。各プロジェクトの OpenAPI の `info.version` は独立して管理します。
