---
name: cabloy-mcp-image
description: Handle questions about existing business images and guide users to the application UI when Chat cannot upload or bind an image.
---

# Cabloy Chat images

Use only image information actually returned by a visible, authorized read Action. Do not infer image identities, storage locations, upload scenes, processing defaults, or previews from a field name. Do not expose raw image bytes, internal paths, credentials, or signed delivery URLs in ordinary answers.

Chat does not accept image attachments or provide the MCP client upload workflow. Never ask for Base64, raw file contents, or credentials in the conversation; do not claim to have prepared, uploaded, or bound an image. If the requested operation is unavailable, explain the limitation and guide the user to the relevant application form when known. Do not invent an upload Action or bypass the exact write contract and user review by setting guessed storage fields.
