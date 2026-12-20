# Compose a scenario from existing responses

[日本語](../create-scenario.md) · [Guide](../../docs/en/README.md)

Identify the project, scenario name, target screen state, action order and relevant operations.

> Add retry-demo to sample-user-management. Fail the user list twice with 500 and then keep returning success. Delay only the family list by two seconds.

1. Read the [scenario guide](../../docs/en/scenarios.md) and inspect paths, settings and scenarios. Check candidate availability for each method. List any missing prerequisites.
2. Create or explicitly update only `scenarios/<name>.yaml`. Keep JSON, regular settings and the active scenario unchanged. Override only required operations. Use all only when every affected operation supports it.
3. Each operation’s sequence holds its last response and is shared across clients. It cannot enforce ordering across different APIs. Avoid combining rules and sequence for one operation.
4. Run `npm run validate -- --project <name>`. Provide the startup command, expected results per operation, how to deactivate the scenario and any checks not run.
