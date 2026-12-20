# Use AI to prepare mocks

Documentation for **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[日本語](../ai-guide.md) · [Guide](README.md)

Pick a file and ask an assistant with repository access to follow it. For chat, supply the prompt text, relevant definitions and fictional data. The server itself never calls an AI service. Check your organization’s rules before sharing internal material.

| Goal | Prompt |
|---|---|
| Define paths and response choices from a contract or model | [API definition](../../prompts/en/create-api.md) |
| Populate a body with specified data | [Response data](../../prompts/en/create-response.md) |
| Identify manual test cases for a screen | [Test patterns](../../prompts/en/create-test-patterns.md) |
| Combine existing responses to reproduce a state | [Scenario](../../prompts/en/create-scenario.md) |

## Sample request

> Follow prompts/en/create-test-patterns.md for the user list in sample-user-management. The screen sorts GET /users by name and shows a hint for an empty list. Include long names and failed requests. Propose cases only and leave files unchanged.

Choose cases from the proposal. Add missing patterns to the API definition, run `generate`, then populate the JSON. Review selections and scenarios, run `validate` and check a real request. Verify any steps the assistant could not run.
