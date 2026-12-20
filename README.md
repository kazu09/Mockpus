# 🐙Mockpus

Documentation for **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[日本語](README.ja.md) · [Guides](docs/en/README.md) · [CLI](docs/en/cli.md) · [AI prompts](docs/en/ai-guide.md)

Mockpus is a local mock API server for mobile app development. Point your app at Mockpus once, then edit YAML or JSON to test an empty list, a slow request or a failed login without rebuilding the app.

Define routes in OpenAPI 3.1, keep response bodies in JSON files and choose which response to send in YAML. After installing dependencies, you can run the server offline.

## Try the sample

Use Node.js 26 and npm. From the repository root, run the following commands. If you use nvm, `nvm install 26.15.0` installs the tested version.

```sh
npm ci
npm start -- --project sample-user-management
```

Keep the server running. In a second terminal, request the user list.

```sh
curl -i http://127.0.0.1:3000/users
```

Expect HTTP 200 and two users. The server terminal shows the request log. Browse the sample API in [Swagger UI](http://127.0.0.1:3000/__docs).

## Reproduce a retry

In [settings/users.yaml](projects/sample-user-management/settings/users.yaml), replace only the `GET /users` entry. Keep `POST /users` intact.

```yaml
GET /users:
  sequence: [500, 500, normal]
```

Repeat the curl command four times. With no other clients, the statuses are **500 → 500 → 200 → 200**. The last response stays active. To restore the original behavior, replace the entire entry with `GET /users: normal`.

| What to test | Setting in the same file |
|---|---|
| Empty list | `GET /users: empty` |
| Expired session | `GET /users: 401` |
| Loading indicator | `GET /users: { pattern: normal, delay: 3000 }` |
| Broken JSON | `GET /users: { fault: invalidJson }` |
| Dropped connection | `GET /users: { fault: disconnect }` |

Edit [normal.json](projects/sample-user-management/responses/users/get/normal.json) to change the actual data. Settings and external bodies take effect on the next request. Changes to API definitions require regeneration and a restart. Stop the server with Ctrl+C.

## Connect your app

| Client | Base URL for this sample |
|---|---|
| PC or iOS Simulator | `http://localhost:3000` |
| Android Emulator | `http://10.0.2.2:3000` |
| Physical device | Start with `--lan` and use the PC's printed LAN URL |

Use fictional data. The default server accepts local connections only. With `--lan`, the API and documentation are accessible without authentication on all IPv4 interfaces. Use a trusted network. [Mobile setup](docs/en/mobile-testing.md) · [HTTPS](docs/en/https.md) · [Logs and masking](docs/en/logging.md)

## Explore the projects

| Sample | Port | What to try |
|---|---:|---|
| [User management](projects/sample-user-management) | 3000 | Retries, missing fields and incorrect types |
| [Shopping](projects/sample-shopping) | 3001 | Out-of-stock items and failed orders |
| [Social](projects/sample-social) | 3002 | Pagination, image uploads and request rules |

[Create your first API](docs/en/getting-started.md) or [switch several responses together](docs/en/scenarios.md). The optional [AI prompts](docs/en/ai-guide.md) help you turn a model or screen specification into API definitions, test data and manual test cases.

## Beta limitations

- The server supports a [subset of OpenAPI 3.1](docs/en/api-definition.md). Writes return configured examples and do not update later reads.
- JSON integers outside JavaScript’s safe range can lose precision. Check large numeric IDs before relying on a test.
- Avoid duplicate routes that differ only by a trailing slash. Reserve `/__docs` for Swagger UI. Check external schema references in Swagger UI even after validation.
- CLI messages and sample comments are primarily in Japanese.

## Development

```sh
npm run check
npm run validate
npm test
```

The full suite uses local ports and OpenSSL with `req -addext` support. Run `npm run test:core` for unit tests without opening ports.

[Code guide](docs/en/architecture.md) · [Troubleshooting](docs/en/troubleshooting.md) · [MIT License](LICENSE)
