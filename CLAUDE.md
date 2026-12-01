@AGENTS.md

## Claude Code notes

- `.claude/launch.json` defines the `site` preview server; use it instead of starting one in the shell.
- `.claude/settings.json` denies deploys and secrets, and its hooks block pushes to `main` and secret access. Don't work around them; ask the user to run those commands.
- For Cloudflare static-assets, headers and Wrangler details, check current Cloudflare docs rather than memory.
