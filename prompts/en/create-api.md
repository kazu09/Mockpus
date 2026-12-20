# Define a mock API

[日本語](../create-api.md) · [Guide](../../docs/en/README.md)

Collect the project, HTTP methods and paths, a contract, model or JSON sample, and the required statuses and pattern names.

> Add GET /notifications to my-app. Use normal and empty for 200 and maintenance for 503. The success body is an array of notification IDs and titles.

1. Read the [definition guide](../../docs/en/api-definition.md) and `projects/sample-user-management`. Use `npm run create -- --project <name>` only for a requested new project.
2. Inspect existing operations and selections. Change only the requested project. Identify unknowns such as paths or error contracts that a model cannot establish.
3. Register relative path references in `openapi.yaml`. Keep all methods for one path in `paths/<group>.yaml`. Give each operation a unique operationId, a readable summary and its own responses including errors.
4. Reference JSON via `../responses/<group>/<pattern>.json`. For multiple methods add a directory such as `get/` below the group. Preserve existing bodies and update references if moving files.
5. Check the effect on existing settings and run `npm run generate -- --project <name>`. Leave schema and settings generation to the CLI. If bodies are requested, follow [response creation](create-response.md) and use fictional values.
6. Run `npm run validate -- --project <name>`. Report added operations, unfinished bodies, assumptions, verification results, restart requirements and a curl check. Explicitly list any skipped checks.
