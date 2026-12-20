# config.yaml の設定

対象バージョン **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[English](en/configuration.md) · [ガイド](README.md)

各プロジェクトの `config.yaml` の初期値です。省略した項目には既定値を使います。未知のキーはエラーになります。

```yaml
server:
  port: 3000
  host: 127.0.0.1
  https: false
log:
  level: normal
  color: true
  timestamp: true
  requestId: true
  save: false
  mask: []
global:
  delay: 0
scenario: null
```

| 項目 | 型と設定できる内容 |
|---|---|
| server.port | 整数 1〜65535。`--port` を優先 |
| server.host | 文字列。PC内は `127.0.0.1`、全IPv4は `0.0.0.0` または `--lan` |
| server.https | 真偽値。`--https` でも有効化。[証明書](https.md)が必要 |
| log.level | `minimal`、`normal`、`verbose`。`--verbose` は詳細表示 |
| log.color | 真偽値。対応端末で色を付ける |
| log.timestamp | 真偽値。時刻を表示 |
| log.requestId | 真偽値。通信ごとに連番を表示 |
| log.save | 真偽値。通信をファイルに追記 |
| log.mask | 追加で隠すキーの文字列配列。`[pin, address]` など |
| global.delay | 整数 0〜600000 ミリ秒。個別指定を優先 |
| scenario | 拡張子なしの名前または `null`。`--scenario` を優先 |

`server` と `log` の変更は再起動後、`global.delay` と `scenario` は次の通信で反映します。起動引数を外すには停止して起動し直します。ログの真偽値は明示的な `null` が有効扱いになるため、無効化には `false` を使います。

[ログの扱い](logging.md) · [シナリオの優先順位](scenarios.md)
