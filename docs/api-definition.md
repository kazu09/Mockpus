# モックAPI定義ガイド

対象バージョン **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[English](en/api-definition.md) · [ガイド](README.md)

## 何を編集するか

| 目的 | 場所 | 反映 |
|---|---|---|
| 状態・遅延の変更 | settings/*.yaml | 次の通信 |
| 返却データの編集 | responses/**/*.json | 次の通信 |
| 一括変更 | config.yaml の scenario、scenarios/*.yaml | 次の通信 |
| 全体の待ち時間 | config.yaml の global.delay | 次の通信 |
| ポート・ホスト・ログ | config.yaml | 再起動 |
| API追加・削除 | openapi.yaml、paths/*.yaml | 設定生成後に再起動 |

設定は全件を検証してから変更します。起動時に不正なら停止し、実行中は直前の正常な選択を維持して警告します。外部JSONの破損は当該操作の実行時に500を返します。

## 設定のルール

1. settings/ 配下の .yaml を読み込みます。同じ操作の重複はエラーです。旧 settings.json は分割設定が1つもない場合だけ読み込みます。
2. 操作は大文字のHTTPメソッドとOpenAPIのパスで指定します。例は `GET /users/{id}` です。実際のidの値は問いません。
3. ステータスだけなら指定コード内の normal、なければ定義順の先頭を使います。パターンだけなら対応するコードを選びます。同名が複数コードにあれば両方指定します。
4. 両方省略した操作は200、最初の2xx、先頭のコードの順に探します。delay は0〜600000ミリ秒で、個別指定が global.delay より優先です。0で全体遅延を解除できます。
5. シナリオは個別設定を操作単位で置き換えます。シナリオ内では操作ごとの指定が all より優先です。起動引数 `--scenario demo` は config.yaml より優先します。
6. sequence はリクエストの受信順に進み、最後の状態を維持します。カウンターはサーバー内の操作単位で全端末に共有されます。選択内容の変更または再起動でリセットします。

```yaml
GET /users:
  sequence:
    - status: 500
      delay: 1000
    - 503
    - pattern: normal
```

## ファイル名の揃え方

同じパスには同じ名前を使います。たとえば `/users/{id}` は `paths/users-id.yaml`、`settings/users-id.yaml`、`responses/users-id/` です。操作が1つなら直下にJSONを置き、複数なら `get/normal.json`、`put/success.json` のようにHTTPメソッドごとに分けます。2つ目の操作を追加するときは既存ファイルも移動し、`externalValue` を更新します。

## API追加の例

新規作成時は `openapi.yaml` の `paths: {}` を次の内容に置き換えます。既存のパスがある場合は、同じ `paths` の下に `/notifications` を追加します。

```yaml
paths:
  /notifications:
    $ref: ./paths/notifications.yaml
```

paths/notifications.yaml を作ります。

```yaml
get:
  operationId: getNotifications
  summary: 通知一覧
  responses:
    '200':
      description: 取得成功
      headers:
        X-Total:
          schema: { type: integer }
          example: 1
      content:
        application/json:
          examples:
            normal:
              externalValue: ../responses/notifications/normal.json
            empty:
              value: []
    '503':
      description: メンテナンス中
      content:
        application/json:
          examples:
            maintenance:
              externalValue: ../responses/notifications/maintenance.json
```

`npm run generate -- --project my-app` で不足する responses/ 内のJSONを {} で作成します。配列を期待する場合などは実際のデータに置き換えます。既存JSONは維持します。設定の値を維持してコメントとスキーマを再生成するので、手書きのコメントや整形は置き換わります。削除したAPIの古い設定がある場合は手動で整理してください。設定グループはパス定義ファイル名を使い、操作の x-group で変更できます。最後に `npm run validate -- --project my-app` と再起動で確認します。

## 対応範囲

- OpenAPI 3.1 のうちモックに必要な部分を検証します。必須の operationId は一意にしてください。スキーマからのデータ合成やOpenAPI全体の適合性検査は行いません。
- GET、POST、PUT、PATCH、DELETE、HEAD、OPTIONS、TRACE が対象です。固定パスまたは1区間の変数に対応し、固定パスが優先です。入力値による分岐には [rules](mobile-testing.md) が使えます。状態の永続化はありません。
- 200〜599の具体的なコードを使います。204など本文なしの応答では content を省きます。1ステータスに指定できるメディアタイプは1つです。バイナリは responses/ のファイルを externalValue で指定します。JSONは application/json または +json で終わるメディアタイプの example または examples の value / externalValue で指定します。ヘッダーは headers の example に文字列、数値、真偽値を設定します。
- 外部参照はプロジェクト内のローカルファイルに限定します。パス定義の $ref はルートから、externalValue は定義元のファイルからの相対パスです。リモート参照やJSON Pointerは扱いません。
- エラーは各操作の responses に明記します。同じパスでも GET と POST は独立しています。シナリオで all: 503 を指定する場合、対象の全操作に503の定義が必要です。
