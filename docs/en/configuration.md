# Configure config.yaml

Documentation for **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[日本語](../configuration.md) · [Guide](README.md)

Each project has its own `config.yaml`. Omitted fields use the defaults below. Unknown keys cause validation errors.

```yaml
server:
  port: 3000
  host: 127.0.0.1
  https: false
log:
  level: normal
  color: true
  timestamp: true
  requestId: true
  save: false
  mask: []
global:
  delay: 0
scenario: null
```

| Field | Type and accepted values |
|---|---|
| server.port | Integer from 1 to 65535. `--port` takes priority |
| server.host | String. Use `127.0.0.1` for local access or `0.0.0.0` / `--lan` for all IPv4 interfaces |
| server.https | Boolean. `--https` also enables TLS. Requires a [certificate](https.md) |
| log.level | `minimal`, `normal` or `verbose`. `--verbose` forces detailed output |
| log.color | Boolean. Colorize status in supported terminals |
| log.timestamp | Boolean. Show the time |
| log.requestId | Boolean. Show a request counter |
| log.save | Boolean. Append traffic to a file |
| log.mask | Array of additional key names to mask, e.g. `[pin, address]` |
| global.delay | Integer from 0 to 600000 ms. Per-response settings take priority |
| scenario | Name without extension or `null`. `--scenario` takes priority |

Restart after changing `server` or `log`. Changes to `global.delay` and `scenario` apply on the next request. Stop and start again to remove a CLI override. Use `false` to disable a logging flag because explicit `null` enables it.

[Log handling](logging.md) · [Scenario precedence](scenarios.md)
