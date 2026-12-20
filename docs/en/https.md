# Development HTTPS

Documentation for **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[日本語](../https.md) · [Guide](README.md)

Use OpenSSL with `req -addext` support. Stop the target server first.

```sh
npm run cert -- --project sample-social
npm start -- --project sample-social --https
```

Use the generated certificate from another terminal to verify the connection.

```sh
curl --cacert projects/sample-social/.certs/cert.pem https://127.0.0.1:3002/timeline
```

The port stays the same. Set `server.https` to true for subsequent starts. The self-signed certificate lasts 30 days and covers localhost, 127.0.0.1, ::1 and 10.0.2.2.

For a physical device, add `--ip <PC-LAN-IP>` when issuing and `--lan --https` when starting. Connect to that IP and configure the development client to trust `cert.pem`. Keep the private `key.pem` on the PC and out of version control.

Issuing never overwrites `.certs`. When the IP changes or the certificate expires, stop the server, move that directory to secure storage, reissue and update client trust.
