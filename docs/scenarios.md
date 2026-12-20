# シナリオの作成と解除

対象バージョン **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[English](en/scenarios.md) · [ガイド](README.md)

レスポンスJSONは本文を決めます。シナリオは既存の候補から複数のAPIの応答をまとめて選びます。`sample-user-management/scenarios/demo.yaml` で動作を確認できます。

```yaml
GET /users:
  sequence: [500, 500, normal]
GET /families:
  pattern: normal
  delay: 500
```

```sh
npm start -- --project sample-user-management --scenario demo
```

別のターミナルで `curl -i http://localhost:3000/users` を4回実行すると、ほかの端末から通信がない場合は500、500、200、200になります。`GET /families` は通常応答を500ミリ秒遅らせます。

## 保存だけで切り替える

1. `--scenario` なしで起動します。独自の設定は `scenarios/<name>.yaml` に保存します。
2. `config.yaml` で `scenario: demo` など拡張子なしの名前を指定します。`scenario: null` で個別設定に戻ります。
3. `npm run validate -- --project sample-user-management` で未使用のシナリオも検証します。

シナリオ内の個別キー、`all`、通常の設定の順で優先します。操作単位で置き換えるので、元の遅延も必要なら再指定します。`all: 503` には対象操作すべてで503の定義が必要です。
