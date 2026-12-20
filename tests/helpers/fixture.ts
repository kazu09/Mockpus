import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestContext } from "node:test";
import { stringify } from "yaml";
import { loadProject } from "../../src/openapi/loader.ts";

export function fixture(t: TestContext) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "mock-")));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const dir of ["paths", "scenarios", "responses/hello"]) {
    mkdirSync(join(root, dir), { recursive: true });
  }
  const write = (file: string, fileContent: unknown) =>
    writeFileSync(
      join(root, file),
      typeof fileContent === "string"
        ? fileContent
        : file.endsWith(".json")
        ? JSON.stringify(fileContent)
        : stringify(fileContent)
    );
  const response = {
    description: "ok",
    content: {
      "application/json": {
        examples: {
          normal: { value: [1] },
          empty: { value: [] },
        },
      },
    },
  };
  function errorResponse(code: string) {
    return {
      description: code,
      content: { "application/json": { examples: { [code]: { value: { code } } } } },
    };
  }
  const post = { ...response, headers: { "X-Test": { example: "yes" } } };
  write("responses/hello/normal.json", { message: "Hello" });
  const normal = { externalValue: "../responses/hello/normal.json" };
  write("paths/hello.yaml", {
    get: {
      operationId: "hello",
      responses: {
        200: { description: "OK", content: { "application/json": { examples: { normal } } } },
        503: errorResponse("maintenance"),
      },
    },
  });
  write("openapi.yaml", {
    openapi: "3.1.0",
    info: { title: "Test", version: "1" },
    paths: {
      "/users/{id}": {
        get: { operationId: "detail", responses: { 200: response } },
        delete: { operationId: "remove", responses: { 204: { description: "deleted" } } },
      },
      "/users/me": {
        get: {
          operationId: "me",
          responses: {
            200: { description: "me", content: { "application/json": { example: "me" } } },
          },
        },
      },
      "/users": {
        get: {
          operationId: "list",
          responses: {
            200: response,
            401: errorResponse("unauthorized"),
            500: errorResponse("serverError"),
            503: errorResponse("maintenance"),
          },
        },
        post: { operationId: "add", responses: { 201: post } },
      },
      "/hello": { $ref: "./paths/hello.yaml" },
    },
  });
  write("scenarios/maintenance.yaml", { "GET /users": 503, "GET /hello": 503 });
  write("scenarios/demo.yaml", { "GET /users": { sequence: [500, 500, "normal"] } });
  return { root, write, project: loadProject(root) };
}
