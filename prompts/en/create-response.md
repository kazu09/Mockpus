# Populate response bodies

[日本語](../create-response.md) · [Guide](../../docs/en/README.md)

Create fictional JSON data for an existing response pattern using the supplied requirements.

> Update the 200 normal body for GET /users in my-app. Use unique integer IDs, string names and integer or null ages. Include two null ages among ten records.

1. Resolve externalValue from the project, method, path, status and pattern. Flag shared files and affected patterns before editing.
2. Edit only the selected JSON. For missing patterns or inline examples propose the necessary [API change](create-api.md). For a missing file already referenced in the definition, recommend generate.
3. Preserve array or object shape, field names, types, required fields, linked IDs and count in valid cases. Change only the requested fields for negative cases. Distinguish omitted keys from null. Keep JSON syntactically valid. Never use real personal data or tokens.
4. Read the JSON back, verify constraints and run `npm run validate -- --project <name>`. Report file, count, intentional contract violations, the selection setting and anything unverified.
