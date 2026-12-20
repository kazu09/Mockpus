# Read request logs

Documentation for **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[日本語](../logging.md) · [Guide](README.md)

Logs appear in the server terminal. Send requests from a second terminal.

```sh
npm start -- --project sample-user-management --verbose
```

```sh
curl -i 'http://localhost:3000/users/42?page=2'
```

`minimal` shows method, path, result and duration. `normal` adds pattern, configured delay, payload size and client address. `verbose` shows id under Path Parameters and page under Query Parameters, plus headers and bodies. `aborted` means the connection closed before the response finished.

## Save and search

Set `save: true` in the existing log section of `config.yaml` and restart. Starting with the first request, each record occupies one line in the project’s `logs/requests.jsonl`.

```sh
npm run logs -- --project sample-user-management --method GET --status 200 --search /users
npm run logs -- --project sample-user-management --status aborted
```

Only saved lines satisfying every supplied filter are printed. There is no automatic rotation. Disable saving and restart before removing old logs.

Keys such as Authorization, Cookie, password, token and email are masked. Extra keys in `mask: [pin, address]` use case-insensitive exact matching. Paths, IP addresses and free text can remain visible. Use fictional data only.
