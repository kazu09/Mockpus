# API definitions

Documentation for **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[日本語](../api-definition.md) · [Guide](README.md)

## Where to edit

| Task | File | Takes effect |
|---|---|---|
| Select responses and delays | `settings/*.yaml` | Next request |
| Change external bodies | `responses/**/*.json` | Next request |
| Override multiple operations | `scenario` in config.yaml and `scenarios/*.yaml` | Next request |
| Set the default delay | `global.delay` in config.yaml | Next request |
| Change port, host or logs | `config.yaml` | Restart |
| Add or remove operations | `openapi.yaml` and `paths/*.yaml` | Generate and restart |

Invalid settings block startup. During reload the server warns and keeps the last valid settings. Malformed external JSON can produce a 500 when the operation runs.

## Settings

Read [response settings](response-settings.md) for defaults, delay ranges and sequences. Use uppercase HTTP methods and the OpenAPI path, such as `GET /users/{id}`. Settings keys must be unique across YAML files. Legacy settings.json is read only if no settings YAML exists. A [scenario](scenarios.md) can override entire entries.

```yaml
GET /users:
  sequence:
    - status: 500
      delay: 1000
    - 503
    - pattern: normal
```

## Naming

Use the same stem for each path. For `/users/{id}` use `paths/users-id.yaml`, `settings/users-id.yaml` and `responses/users-id/`. Place JSON directly in the response directory for a single operation. For multiple methods use `get/normal.json` and `put/success.json`. When adding a second method, move existing files and update externalValue.

## Add a notifications endpoint

Replace `paths: {}` in a new openapi.yaml with this block. For an existing project, add the path under its existing paths key.

```yaml
paths:
  /notifications:
    $ref: ./paths/notifications.yaml
```

Create `paths/notifications.yaml`.

```yaml
get:
  operationId: getNotifications
  summary: Notifications
  responses:
    '200':
      description: Success
      headers:
        X-Total:
          schema: { type: integer }
          example: 1
      content:
        application/json:
          examples:
            normal:
              externalValue: ../responses/notifications/normal.json
            empty:
              value: []
    '503':
      description: Maintenance
      content:
        application/json:
          examples:
            maintenance:
              externalValue: ../responses/notifications/maintenance.json
```

Run `npm run generate -- --project my-app`. Missing JSON in responses/ starts as `{}`. Replace it with the actual shape, such as an array. Existing JSON and current YAML selections are preserved. The generator rewrites formatting, comments and the editor schema. Remove stale settings for deleted operations manually. The settings group defaults to the path filename stem and can be overridden with x-group. Run `npm run validate -- --project my-app` and restart.

## Supported definitions

- This tool reads a subset of OpenAPI 3.1. Supply unique operationId values. It does not synthesize data from schemas or validate the entire OpenAPI standard.
- Use GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS or TRACE. A variable must occupy a whole segment. Fixed paths take precedence. [Rules](mobile-testing.md) can branch on requests. Writes do not persist application state.
- Use numeric codes 200–599 and omit content for bodyless responses such as 204. Supply one media type per status. Reference binaries in responses/ with externalValue. JSON uses application/json or a +json type with example or named examples containing value or externalValue. Header examples accept strings, numbers or booleans.
- References stay inside the project. Resolve a path’s $ref from the project root and externalValue from the defining file. Remote references and JSON Pointer references are unsupported.
- Define errors per operation. GET and POST on one path are independent. A scenario applying `all: 503` requires 503 on each affected operation.
