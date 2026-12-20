# Code guide

Documentation for **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[日本語](../architecture.md) · [Guide](README.md)

Keep application-specific APIs in their projects. See [API definitions](api-definition.md).

## From startup to response

1. [index.ts](../../src/index.ts) passes arguments to [commands.ts](../../src/cli/commands.ts). In development, [dev.ts](../../scripts/dev.ts) starts the same entry point and watches TypeScript under src.
2. [server.ts](../../src/server/server.ts) starts HTTP or HTTPS and the management port. [loader.ts](../../src/openapi/loader.ts) creates an operation for each method and path.
3. [router.ts](../../src/server/router.ts) registers docs before logging, then body parsing, routes and error handlers.
4. [settings/loader.ts](../../src/settings/loader.ts) combines individual settings with scenarios. [resolver.ts](../../src/response/resolver.ts) validates the choices and builds response steps.
5. [selector.ts](../../src/response/selector.ts) refreshes settings and applies sequences or rules for each request. It retains the last valid settings if a reload fails.
6. [sender.ts](../../src/response/sender.ts) handles delays, disconnects and sending. External JSON is read again at send time.

## Where to make changes

| Area | Files under src |
|---|---|
| Command parsing and dispatch | cli/arguments.ts, cli/commands.ts |
| Project location and creation | config/paths.ts, project/creator.ts |
| Defaults and configuration | config/constants.ts, config/config.ts |
| Startup, stop and restart | server/server.ts, server/runtime.ts |
| Response examples and docs | openapi/parser.ts, openapi/swagger.ts |
| Generated settings and editor completion | settings/generator.ts, settings/schema.ts |
| Request matching | response/conditions.ts |
| Logging fields | middleware/requestLogger.ts |
| Formatting, masking, storage and search | logger/formatter.ts, logger/masking.ts, logger/storage.ts |
| HTTP errors | middleware/errorHandler.ts |

## Development conventions

Keep functions focused. Validate unknown inputs with shared/utils/validator.ts. Keep constants near their use or in the feature’s constants.ts. Use a single definition for shared limits such as the maximum delay in response/constants.ts. Keep types nearby or in types.ts. Use Japanese TSDoc including parameter descriptions for internal and public functions.

Run `npm run check` for type checks including scripts, `npm run test:core` for unit tests without ports and `npm test` to include integrations. Shared fixtures live in tests/helpers/.

## Update the version

The server reads its version from `package.json`. Run `npm version <new-version> --no-git-tag-version` at the repository root to update the lockfile and the version labels in both languages. Run `node scripts/sync-docs-version.ts` to refresh just the labels after a manual edit. Each project's OpenAPI `info.version` is independent.
