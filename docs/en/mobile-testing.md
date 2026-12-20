# Mobile network testing

Documentation for **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[日本語](../mobile-testing.md) · [Guide](README.md)

## Connect a device

| Client | Base URL for sample-social |
|---|---|
| PC or iOS Simulator | `http://localhost:3002` |
| Android Emulator | `http://10.0.2.2:3002` |
| Physical device | Start with `--lan` and use the PC’s printed LAN URL |

Use the same network for a physical device. With `--lan`, the API and docs are exposed on all IPv4 interfaces without authentication. Use a trusted network and fictional data. The development app may need permission for local or HTTP traffic.

## Exercise the sample

```sh
npm start -- --project sample-social --scenario mobile --verbose
```

Run these in another terminal.

```sh
curl -i http://127.0.0.1:3002/timeline
curl -i 'http://127.0.0.1:3002/timeline?page=2'
curl -i -H 'X-Demo: broken' http://127.0.0.1:3002/timeline
curl -i -H 'X-Demo: offline' http://127.0.0.1:3002/timeline
curl -i -F 'image=@projects/sample-social/responses/media/get/sample.png;type=image/png' http://127.0.0.1:3002/media
curl -i -X POST http://127.0.0.1:3002/media
curl -o /tmp/mock-media.png http://127.0.0.1:3002/media
```

Expect the first page after 100–500 ms, the last page, a 200 with malformed JSON, a dropped connection, a 201 upload, a 400 for a missing image and a PNG download. The curl error for the dropped connection is intentional.

Open [read-only Swagger UI](http://127.0.0.1:3002/__docs) for definitions and examples. Check the active response in the server terminal.

## Change the behavior

This excerpt is from [mobile.yaml](../../projects/sample-social/scenarios/mobile.yaml). To edit regular settings instead, start without `--scenario mobile` and change the operation in `settings/*.yaml`.

```yaml
GET /timeline:
  pattern: first
  delay: [100, 500]
  rules:
    - when: { query: { page: 2 } }
      then: last
    - when: { headers: { X-Demo: broken } }
      then: { fault: invalidJson }
    - when: { headers: { X-Demo: offline } }
      then: { fault: disconnect }
```

- Set `GET /timeline: { fault: disconnect }` to drop every request to that operation. To exercise a timeout, use a delay longer than the client timeout. A range samples a fresh delay in milliseconds per request.
- The first matching rule wins. Unmatched requests use the outer pattern and delay. When a matching then omits delay it uses global.delay. Rules and sequences are mutually exclusive.
- All specified fields must match. Path parameters, query and headers compare as text. Header names ignore case. Body and file comparisons preserve types. Objects match by specified fields and arrays must match in full.
- The [media operation](../../projects/sample-social/paths/media.yaml) references a PNG via externalValue. Multipart requests have a 10 MiB limit after decompression. Match text in body and file metadata in files by name, type and size in bytes. Repeated fields become arrays. Uploaded bytes are neither inspected for image validity nor stored. GET returns the predefined image.

## Save and search logs

Update the existing log section in config.yaml and restart.

```yaml
log:
  level: verbose
  save: true
  mask: [pin, address]
```

```sh
npm run logs -- --project sample-social --method POST --status 201 --search /media
npm run logs -- --project sample-social --status aborted
```

Filters are optional. Saving defaults to off. Traffic is appended to `logs/requests.jsonl` with no automatic deletion. Read [logging](logging.md) for masking and retention details.

## Test HTTPS

Stop the HTTP server first. Use OpenSSL with `req -addext` support.

```sh
npm run cert -- --project sample-social
npm start -- --project sample-social --https
```

Verify from another terminal.

```sh
curl --cacert projects/sample-social/.certs/cert.pem https://127.0.0.1:3002/timeline
```

See [development HTTPS](https.md) for client trust, physical devices, private key handling and renewal.
