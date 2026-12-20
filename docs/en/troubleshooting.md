# Troubleshooting

Documentation for **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[日本語](../troubleshooting.md) · [Guide](README.md)

Check the actual port with `npm run status` and run `npm run validate -- --project my-app` with your project name.

| Symptom | What to check |
|---|---|
| 操作がありません (no operations) | [Add an API](api-definition.md) after create, then run generate |
| Port in use | Choose an available port with `--port 3010` |
| 未定義のAPIです (unknown API) | Check method, case and path. Call `/users/{id}` as `/users/42` |
| HTTP 500 | Check `curl -i` for `X-Mock-Error: true`. If present inspect the file and server logs. Otherwise check the selected response |
| Stale response | Check `--scenario`, scenario defaults and YAML errors. Regenerate and restart after definition changes |
| Device cannot connect | Check the [address](mobile-testing.md), LAN, firewall, app permissions and protocol |
| Missing request logs | Look in the server terminal. Enable [saving](logging.md) before searching history |
| Certificate error | Check expiration, target IP and [client trust](https.md) |

Validation does not check JSON field types against your app model. Compare the actual body with the model when decoding fails.
