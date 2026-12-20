# Switch responses

Documentation for **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[日本語](../response-settings.md) · [Guide](README.md)

In `sample-user-management/settings/users.yaml` replace only the matching entry. Keep other methods intact. Check the generated comments and `paths/users.yaml` for available choices.

```yaml
GET /users:
  status: 200
  pattern: empty
  delay: 1500
```

The next `GET /users` returns an empty array after 1.5 seconds. Pick one alternative below at a time.

| Setting | Result |
|---|---|
| `GET /users: normal` | Default user list |
| `GET /users: 401` | Defined authentication error |
| `GET /users: { delay: [100, 500] }` | Random delay of 100–500 ms |
| `GET /users: { fault: disconnect }` | Disconnect before sending |
| `GET /users: { fault: invalidJson }` | Send malformed JSON |
| `GET /users: { sequence: [500, 500, normal] }` | Fail twice and keep returning success |

Use an integer for the status and a string for the pattern. Supply both for ambiguous names. The default preference is 200, then the first 2xx, then the first available status. Within it, normal wins. Delays range from 0 to 600000 ms. Zero overrides a global delay.

Clients of the same server share the sequence position. Changing that operation’s response plan or restarting resets it. Use either `sequence` or `rules`. Reserve `invalidJson` for JSON responses with a body and avoid it for HEAD.

External JSON is read when sending. Malformed JSON produces a 500. If a settings reload fails, the last valid settings remain active. See [rules](mobile-testing.md) and [scenarios](scenarios.md).
