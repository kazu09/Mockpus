import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createServer as secure, get } from "node:https";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fixture } from "../helpers/fixture.ts";
import { readConfig } from "../../src/config/config.ts";
import { generateSettings } from "../../src/settings/generator.ts";
import { loadProject } from "../../src/openapi/loader.ts";
import { listen } from "../../src/server/runtime.ts";
import { createApp } from "../../src/server/router.ts";
import { issueCertificate, loadCredentials } from "../../src/server/tls.ts";
import { searchLogs } from "../../src/logger/storage.ts";

test("モバイル向けの遅延、通信切断、JSON破損、条件分岐、ログ検索", async (t) => {
  const { project, root, write } = fixture(t);
  generateSettings(project);
  write("settings/default.yaml", {
    "GET /users": {
      delay: [30, 55],
      rules: [
        { when: { query: { page: 2 } }, then: "empty" },
        { when: { headers: { "X-Demo": "broken" } }, then: { fault: "invalidJson" } },
        { when: { headers: { "X-Demo": "disconnect" } }, then: { fault: "disconnect" } },
      ],
    },
    "GET /users/{id}": { rules: [{ when: { params: { id: 42 } }, then: "empty" }] },
    "POST /users": { rules: [{ when: { body: { user: { id: 1 } } }, then: "empty" }] },
  });
  const log = { ...readConfig(root).log, level: "verbose" as const, mask: ["pin"], save: true };
  const output = t.mock.method(console, "info", () => {});
  const { app, selector } = createApp(project, log);
  const ms = selector.select("GET /users").delay;
  assert.ok(ms >= 30 && ms <= 55);
  const server = createServer(app);
  const url = "http://127.0.0.1:" + (await listen(server, 0, "127.0.0.1"));
  t.after(() => {
    server.close();
  });
  assert.deepEqual(await (await fetch(url + "/users?page=2")).json(), []);
  assert.deepEqual(await (await fetch(url + "/users/42")).json(), []);
  const post = await fetch(url + "/users", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer example-secret" },
    body: JSON.stringify({
      user: { id: 1, pin: "example-pin", password: "example-password" },
      note: "1行目\r\n2行目\n3行目",
      literal: "a\\nb",
    }),
  });
  assert.deepEqual(await post.json(), []);
  const broken = await fetch(url + "/users", { headers: { "X-Demo": "broken" } });
  assert.equal(broken.status, 200);
  await assert.rejects(broken.json(), SyntaxError);
  await assert.rejects(fetch(url + "/users", { headers: { "X-Demo": "disconnect" } }));
  const saved = readFileSync(join(root, "logs", "requests.jsonl"), "utf8");
  const displayed = output.mock.calls.map((call) => String(call.arguments[0])).join("\n");
  // \n は改行、\{ は文字としての波括弧。見出しから各項目までの空行と字下げも検証する。
  assert.match(displayed, /\n\n▶ Request\n\n  Query Parameters\n    \{\n      "page": "2"/);
  assert.match(displayed, /Path Parameters\n    \{\n      "id": "42"/);
  // 改行後の「空白 +」は、字下げの空白が1文字以上あることを表す。
  assert.match(displayed, /1行目\n +2行目\n +3行目/);
  assert.ok(displayed.includes(JSON.stringify("a\\nb")));
  assert.match(displayed, /\n\n◀ Response\n\n  Headers\n/);
  // \[\] は空配列を表す文字列 [] に一致する。
  assert.match(displayed, /\n\n  Body\n    \[\]/);
  assert.equal(saved.trim().split("\n").length, 5);
  assert.ok(saved.includes(JSON.stringify("1行目\r\n2行目\n3行目")));
  assert.match(saved, /aborted/);
  // * は繰り返しを表すため、マスク文字そのものを探すときは \* と書く。
  assert.match(saved, /\*\*\*/);
  // example- の後ろが secret、pin、password のどれでも、元の値がログに残っていないことを確認する。
  for (const logOutput of [saved, JSON.stringify(output.mock.calls)])
    assert.doesNotMatch(logOutput, /example-(secret|pin|password)/);
  const hits = t.mock.method(console, "log", () => {});
  await searchLogs(root, { method: "post", status: "201", search: "users" });
  assert.equal(hits.mock.callCount(), 1);
});

test("multipart、バイナリ応答、Swagger UIのローカル配信", async (t) => {
  const { root, write } = fixture(t);
  const data = Buffer.from([0, 128, 255, 42]);
  const { writeFileSync } = await import("node:fs");
  writeFileSync(join(root, "responses/data.bin"), data);
  write("openapi.yaml", {
    openapi: "3.1.0",
    info: { title: "File", version: "1" },
    paths: {
      "/hello": { $ref: "./paths/hello.yaml" },
      "/media": {
        get: {
          operationId: "download",
          responses: {
            200: {
              description: "test",
              content: {
                "application/octet-stream": {
                  examples: { test: { externalValue: "./responses/data.bin" } },
                },
              },
            },
          },
        },
        post: {
          operationId: "upload",
          responses: { 201: { description: "ok" }, 400: { description: "invalid" } },
        },
      },
    },
  });
  mkdirSync(join(root, "settings"));
  write("settings/media.yaml", {
    "POST /media": {
      status: 400,
      rules: [{ when: { body: { label: "test" }, files: { image: { size: 4 } } }, then: 201 }],
    },
  });
  const { app } = createApp(loadProject(root), readConfig(root).log);
  const server = createServer(app);
  const url = "http://127.0.0.1:" + (await listen(server, 0, "127.0.0.1"));
  t.after(() => {
    server.close();
  });
  const form = new FormData();
  form.append("label", "test");
  form.append("image", new Blob([data]), "test.bin");
  assert.equal((await fetch(url + "/media", { method: "POST", body: form })).status, 201);
  assert.equal((await fetch(url + "/media", { method: "POST" })).status, 400);
  assert.deepEqual(Buffer.from(await (await fetch(url + "/media")).arrayBuffer()), data);
  assert.match(await (await fetch(url + "/__docs")).text(), /SwaggerUIBundle/);
  assert.match(await (await fetch(url + "/__docs/openapi.json")).text(), /Hello/);
  assert.equal((await fetch(url + "/__docs/swagger-ui-bundle.js", { method: "HEAD" })).status, 200);
});

test("自己署名証明書を指定してHTTPS接続を検証する", async (t) => {
  const { root, project } = fixture(t);
  issueCertificate(root, "192.0.2.1");
  assert.throws(() => issueCertificate(root));
  const tls = loadCredentials(root);
  const server = secure(tls, createApp(project, readConfig(root).log).app);
  const port = await listen(server, 0, "127.0.0.1");
  t.after(() => {
    server.close();
  });
  const status = await new Promise((resolve, reject) => {
    get({ host: "127.0.0.1", port, path: "/hello", ca: tls.cert }, (res) => {
      res.resume();
      resolve(res.statusCode);
    }).on("error", reject);
  });
  assert.equal(status, 200);
});

test("multipart の同名項目を保持し、不正な本文と合計容量超過を拒否する", async (t) => {
  const { root, project } = fixture(t);
  const log = { ...readConfig(root).log, level: "verbose" as const, save: true };
  t.mock.method(console, "info", () => {});
  const server = createServer(createApp(project, log).app);
  const url = "http://127.0.0.1:" + (await listen(server, 0, "127.0.0.1")) + "/users";
  t.after(() => { server.close(); });

  const form = new FormData();
  form.append("caption", "画像1");
  form.append("caption", "画像2");
  form.append("image", new Blob(["dummy-content"], { type: "image/png" }), "first.png");
  form.append("image", new Blob([]), "second.bin");
  assert.equal((await fetch(url, { method: "POST", body: form })).status, 201);
  const saved = readFileSync(join(root, "logs", "requests.jsonl"), "utf8");
  const { request } = JSON.parse(saved).details;
  assert.deepEqual(request.body.caption, ["画像1", "画像2"]);
  assert.deepEqual(request.files.image, [
    { name: "first.png", type: "image/png", size: 13 },
    { name: "second.bin", type: "application/octet-stream", size: 0 },
  ]);
  assert.doesNotMatch(saved, /dummy-content/);

  const broken = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "multipart/form-data; boundary=demo" },
    body: '--demo\r\nContent-Disposition: form-data; name="file"; filename="a.txt"\r\n\r\nabc',
  });
  assert.equal(broken.status, 400);
  assert.equal(broken.headers.get("X-Mock-Error"), "true");

  const large = new FormData();
  const file = new Blob([new Uint8Array(5 * 1024 * 1024)]);
  large.append("image", file, "a.bin");
  large.append("image", file, "b.bin");
  assert.equal((await fetch(url, { method: "POST", body: large })).status, 413);
  assert.equal((await fetch(url, { method: "POST", body: form })).status, 201);
});
