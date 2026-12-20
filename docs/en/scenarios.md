# Create and clear scenarios

Documentation for **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[日本語](../scenarios.md) · [Guide](README.md)

A JSON file supplies the body. A scenario selects existing responses across operations. Try the bundled `sample-user-management/scenarios/demo.yaml`.

```yaml
GET /users:
  sequence: [500, 500, normal]
GET /families:
  pattern: normal
  delay: 500
```

```sh
npm start -- --project sample-user-management --scenario demo
```

Run `curl -i http://localhost:3000/users` four times from another terminal. With no other clients, expect 500, 500, 200 and 200. `GET /families` delays its normal response by 500 ms.

## Switch while running

1. Start without `--scenario`. Save your own overrides in `scenarios/<name>.yaml`.
2. Set `scenario: demo` or another name without its extension in `config.yaml`. Use `scenario: null` to restore individual settings.
3. Run `npm run validate -- --project sample-user-management` to check inactive scenarios too.

A scenario’s operation entry wins over `all`, which wins over regular settings. An override replaces the entire operation setting. Repeat any delay you want to keep. Every operation receiving `all: 503` must define 503.
