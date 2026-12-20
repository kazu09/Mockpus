# モバイル通信テスト

対象バージョン **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[English](en/mobile-testing.md) · [ガイド](README.md)

## 端末から接続する

| 接続元 | sample-social の接続先 |
|---|---|
| PC・iOS Simulator | `http://localhost:3002` |
| Android Emulator | `http://10.0.2.2:3002` |
| 実機 | `--lan` を付けて起動し、表示された PC の LAN URL を使用 |

実機は同じネットワークに接続します。`--lan` は全 IPv4 インターフェースで API と仕様書を認証なしで公開します。信頼できるネットワークで架空のデータのみを使います。開発用アプリでローカル通信や HTTP の許可が必要な場合があります。

## サンプルを試す

```sh
npm start -- --project sample-social --scenario mobile --verbose
```

別のターミナルでリポジトリのルートから実行します。

```sh
curl -i http://127.0.0.1:3002/timeline
curl -i 'http://127.0.0.1:3002/timeline?page=2'
curl -i -H 'X-Demo: broken' http://127.0.0.1:3002/timeline
curl -i -H 'X-Demo: offline' http://127.0.0.1:3002/timeline
curl -i -F 'image=@projects/sample-social/responses/media/get/sample.png;type=image/png' http://127.0.0.1:3002/media
curl -i -X POST http://127.0.0.1:3002/media
curl -o /tmp/mock-media.png http://127.0.0.1:3002/media
```

順に先頭ページ（100〜500ms遅延）、最終ページ、200で壊れたJSON、応答前に切断、201作成成功、400画像なし、PNGの取得です。切断時のcurlエラーは想定どおりです。

ブラウザで [Swagger UI](http://127.0.0.1:3002/__docs) を開くとAPI定義とJSON例を閲覧できます。閲覧専用で、選択中のパターンはターミナルで確認します。`/__docs` とその配下は仕様書用です。LAN公開時には仕様書も公開されます。

## 返し方を変える

[mobile.yaml](../projects/sample-social/scenarios/mobile.yaml) の一部です。個別に切り替える場合は起動引数の `--scenario mobile` を外し、対象プロジェクトの `settings/*.yaml` にある操作を編集します。

```yaml
GET /timeline:
  pattern: first
  delay: [100, 500]
  rules:
    - when: { query: { page: 2 } }
      then: last
    - when: { headers: { X-Demo: broken } }
      then: { fault: invalidJson }
    - when: { headers: { X-Demo: offline } }
      then: { fault: disconnect }
```

- アプリを変更せずに全リクエストを切断したいときは、操作の設定を `GET /timeline: { fault: disconnect }` に置き換えます。タイムアウトの確認にはアプリ側の制限より長い `delay` を指定します。単位はミリ秒で、範囲指定時は毎回抽選します。
- `rules` は上から最初に一致した `then` を採用します。どれにも一致しない場合に外側の `pattern` と `delay` を使います。`then` 側で遅延を省くと `global.delay` が適用されます。`sequence` とは併用できません。
- `when` に並べた項目はすべて一致する必要があります。`params`、`query`、`headers` は文字列として照合します。ヘッダー名の大文字小文字は区別しません。`body` はJSONの型を区別し、オブジェクトは指定した項目を比較します。配列は全体が一致する必要があります。
- [画像の定義](../projects/sample-social/paths/media.yaml) では `image/png` の `externalValue` に実ファイルを指定します。multipart/form-data はリクエスト全体で10 MiBまでです。文字列は `body`、ファイルは `files` の項目名ごとに `name`、`type`、`size`（バイト）で判定できます。同名の複数項目は配列です。画像の中身は検証せず、アップロードしたファイルは保存しません。GETでは常に定義済みの画像が返ります。

## ログを保存して検索する

プロジェクトの `config.yaml` の既存の `log` を編集して再起動します。

```yaml
log:
  level: verbose
  save: true
  mask: [pin, address]
```

```sh
npm run logs -- --project sample-social --method POST --status 201 --search /media
npm run logs -- --project sample-social --status aborted
```

各フィルターは省略できます。既定では保存オフです。`log.save` を有効にすると、最初の通信時に `projects/<名前>/logs/` を作成し、`requests.jsonl` に記録します。検索対象はこのファイルだけです。追記式で自動削除はありません。不要になったら保存をオフにして再起動し、ファイルを削除してください。

詳細ログは Authorization、Cookie、password、token、email、phone などを含むキーの値をターミナルと保存ファイルの両方で隠します。`mask` に追加したキーは大文字小文字を区別せず完全一致で隠します。パス、接続元IP、未指定項目の値などは残るため、架空のデータを使ってください。

## HTTPSを試す

OpenSSLの `req -addext` が使える環境で、HTTPサーバーを停止してから実行します。

```sh
npm run cert -- --project sample-social
npm start -- --project sample-social --https
```

別ターミナルで確認します。

```sh
curl --cacert projects/sample-social/.certs/cert.pem https://127.0.0.1:3002/timeline
```

ポートは変わりません。常にHTTPSにするには `config.yaml` の `server.https` を true にします。自己署名証明書は30日間有効で、localhost、127.0.0.1、::1、10.0.2.2 用です。実機で使う場合は発行時に `--ip <PCのLANアドレス>`、起動時に `--lan` も指定します。テスト用クライアント側で証明書を信頼する設定が別途必要です。

既存の `.certs` は上書きしません。再発行時は停止して既存ディレクトリを退避してください。秘密鍵 `key.pem` を端末に配布したり、Gitに登録したりしないでください。
