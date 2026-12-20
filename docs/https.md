# 開発用 HTTPS

対象バージョン **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[English](en/https.md) · [ガイド](README.md)

OpenSSL の `req -addext` が必要です。対象サーバーを停止してから実行します。

```sh
npm run cert -- --project sample-social
npm start -- --project sample-social --https
```

別のターミナルから証明書を指定して確認します。

```sh
curl --cacert projects/sample-social/.certs/cert.pem https://127.0.0.1:3002/timeline
```

ポートは変わりません。常時有効にするには `server.https` を true に設定します。自己署名証明書は30日間有効で、localhost、127.0.0.1、::1、10.0.2.2 を含みます。

実機用には発行時に `--ip <PCのLANアドレス>`、起動時に `--lan --https` を付けます。端末からその IP に接続し、開発用クライアントで `cert.pem` を信頼する設定をします。秘密鍵 `key.pem` はPCに保管し、配布やコミットはしません。

既存の `.certs` は上書きされません。期限切れやIP変更時は停止して既存ディレクトリを安全な場所へ退避し、再発行してクライアントの信頼設定も更新します。
