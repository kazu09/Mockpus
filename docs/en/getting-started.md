# Run your first API

Documentation for **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[日本語](../getting-started.md) · [Guide](README.md)

## Check the connection with a sample

Run these commands at the repository root with Node.js 26 and npm. If you use nvm and need this version, first run `nvm install 26.15.0`. Once dependencies are installed, the server runs offline.

```sh
nvm use 26.15.0
npm ci
npm run list
npm start -- --project sample-user-management
```

Leave this terminal open. Run the following command in another terminal. With the original settings you get HTTP 200 and a JSON array of two users. The first terminal shows the request log.

```sh
curl -i http://127.0.0.1:3000/users
```

Temporarily replace the entire `GET /users` entry in the sample’s `settings/users.yaml` with `GET /users: empty`. Repeat the request to get an empty array. Restore the entry and press Ctrl+C in the server terminal.

## Create your own project

```sh
npm run create -- --project my-app
```

Follow the notifications walkthrough in [API definitions](api-definition.md) to edit `projects/my-app/openapi.yaml` and add `paths/notifications.yaml` inside the project. An empty project cannot start.

```sh
npm run generate -- --project my-app
```

Replace the generated `responses/notifications/normal.json` with this array.

```json
[{"id":1,"title":"Welcome"}]
```

```sh
npm run validate -- --project my-app
npm start -- --project my-app --port 3010
```

Check from another terminal. Expect Welcome in the body and X-Total in the headers.

```sh
curl -i http://127.0.0.1:3010/notifications
```

[Mobile connections](mobile-testing.md) · [Troubleshooting](troubleshooting.md)
