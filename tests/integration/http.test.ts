import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { fixture } from "../helpers/fixture.ts";
import { createApp } from "../../src/server/router.ts";
import { readConfig } from "../../src/config/config.ts";
import { generateSettings } from "../../src/settings/generator.ts";
import { listen, manage, running, stopServer } from "../../src/server/runtime.ts";

test("HTTPでメソッド・パス・本文・ヘッダー・遅延・設定変更を確認", async (t) => {
  const { project, write } = fixture(t);
  generateSettings(project);
  const { app } = createApp(project, readConfig(project.root).log);
  const server = createServer(app);
  const port = await listen(server, 0, "127.0.0.1");
  t.after(() => {
    server.close();
  });
  const request = (path: string, method = "GET") =>
    fetch("http://127.0.0.1:" + port + path, { method });
  assert.deepEqual(await (await request("/users?test=x")).json(), [1]);
  assert.equal(await (await request("/users/me")).json(), "me");
  assert.equal((await request("/users/123")).status, 200);
  assert.equal((await request("/users/123", "DELETE")).status, 204);
  assert.equal((await request("/unknown")).status, 404);
  const post = await request("/users", "POST");
  assert.equal(post.status, 201);
  assert.equal(post.headers.get("x-test"), "yes");
  write("settings/default.yaml", { "GET /users": { sequence: [500, "empty"], delay: 50 } });
  const start = performance.now();
  assert.equal((await request("/users")).status, 500);
  assert.ok(performance.now() - start >= 45);
  assert.deepEqual(await (await request("/users")).json(), []);
  write("responses/hello/normal.json", { message: "updated" });
  assert.deepEqual(await (await request("/hello")).json(), { message: "updated" });
});
test("管理対象の照合と停止後のポート再利用", async (t) => {
  const server = createServer();
  const port = await listen(server, 0, "127.0.0.1");
  const cleanup = await manage("test", port, () => server.close());
  t.after(() => {
    cleanup();
    server.close();
  });
  const info = (await running()).find((s) => s.port === port);
  assert.ok(info);
  await assert.rejects(stopServer({ ...info, token: "wrong" }));
  const closed = once(server, "close");
  await stopServer(info);
  await closed;
  const second = createServer();
  await listen(second, port, "127.0.0.1");
  second.close();
});
