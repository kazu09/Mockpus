# Command reference

Documentation for **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[日本語](../cli.md) · [Guide](README.md)

Run commands at the repository root. The `--` separator passes subsequent options through npm to the tool. Pick the command for your task.

| Command | Purpose |
|---|---|
| `npm run list` | Show projects and configured ports |
| `npm run create -- --project my-app` | Create an empty project |
| `npm run generate -- --project my-app` | Generate missing JSON, settings and editor schema |
| `npm run validate -- --project my-app` | Check definitions and all scenarios. Omit the project to check all projects |
| `npm start -- --project my-app` | Start in the foreground. Stop with Ctrl+C |
| `npm run dev -- --project my-app` | Restart on TypeScript changes under src |
| `npm run status` | Show active ports, PIDs, uptime in seconds and inactive projects |
| `npm run restart -- --port 3010` | Request restart with the original arguments |
| `npm run stop -- --project my-app` | Stop one server |
| `npm run stop:all` | Request shutdown of every server managed by this checkout |
| `npm run logs -- --project my-app` | [Search saved logs](logging.md) |
| `npm run cert -- --project my-app` | [Issue a development certificate](https.md) |

## Startup options

```sh
npm start -- --project sample-social --port 3012 --scenario mobile --verbose
```

Both `start` and `dev` accept `--port`, `--scenario`, `--verbose`, `--https` and `--lan` to override [configuration](configuration.md). With `--lan` the server listens on every IPv4 interface without authentication.

Use `--project` or `--port` to select one server for `stop` or `restart`. Check the server terminal or `status` for completion after the request is accepted. The APIs count in `validate` counts method and path pairs.

## Development

Use `npm run check` for type checking, `npm run test:core` for unit tests without sockets, and `npm test` for the full suite including integration tests. Integration tests require local ports and OpenSSL.
