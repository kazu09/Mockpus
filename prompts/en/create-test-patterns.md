# Plan manual test patterns

[日本語](../create-test-patterns.md) · [Guide](../../docs/en/README.md)

Review the project, screen requirements, user actions, related APIs and models. Propose reproducible manual tests. Default to proposals only.

> Cover the initial user list, scrolling, refresh and retry. Separate cases supported by existing data from cases needing additions.

1. Map actions to operations and inspect available patterns and scenarios. Mark expected outcomes missing from the specification as pending confirmation.
2. Select relevant cases from zero, one or many records, long text, emoji, null, missing keys, wrong types, unknown enum values, expired sessions, partial failures, delays, disconnects and retries.
3. Return a table of priority, steps, API, settings or missing data, expected UI and reset steps. Separate normal and negative cases and reuse existing patterns.
4. If asked to implement, use [definitions](create-api.md), [JSON](create-response.md) or [scenarios](create-scenario.md) for the chosen cases. Limit edits to that project and use fictional data. Separate validation results from checks still needed on a device.
