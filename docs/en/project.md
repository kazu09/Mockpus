# Manage projects

Documentation for **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[日本語](../project.md) · [Guide](README.md)

Run `npm run create -- --project my-app` to create `projects/my-app/`. Use ASCII letters, digits, hyphens and underscores. An existing directory is never overwritten.

| Location | Role |
|---|---|
| `config.yaml` | Startup, logging and scenario settings |
| `openapi.yaml` | API entry point. Starts with `paths: {}` |
| `paths/` | Add one YAML file per path |
| `responses/` | Files sent as response bodies |
| `settings/` | Edit response choices and delays after generation |
| `settings.schema.json` | Generated editor hints. Regenerate instead of editing |
| `scenarios/` | Optional overrides you create for multiple operations |

Add a [first API](getting-started.md) before starting. When removing a path, review obsolete settings and scenario references before regenerating.

## Work with several apps

Run each command in its own terminal.

```sh
npm start -- --project sample-shopping --port 3001
npm start -- --project sample-social --port 3002
```

Two instances of one project share files even on different ports. Use separate project directories to keep settings independent. Share definitions and fictional data. Exclude `logs/`, `.certs/` and the checkout’s `.runtime/`.

## Share a private copy

If you want to maintain a private copy, create an empty private repository. Run these commands in a fresh clone with an origin remote and no upstream remote. Replace PRIVATE_REPOSITORY_URL with the destination URL. Review the history and destination before pushing.

```sh
git remote rename origin upstream
git remote add origin PRIVATE_REPOSITORY_URL
git remote -v
git push -u origin main
```
