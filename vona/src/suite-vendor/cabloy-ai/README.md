# Cabloy AI

Provider-neutral AI SDK v7 integration for Vona, with code-configured provider factories, instance-local provider/model overrides, code-owned `AiScene` beans, an AI facade and persisted private text chat. The companion Zova module provides the authenticated chat page.

- [AI SDK, Agents, and Chat Guide: configuration, scene calls and private chat](../../../../repo-docs/backend/ai-guide.md)
- [Frontend suite](../../../../zova/src/suite/cabloy-ai/README.md)
- [MVP scope and acceptance](../../../../repo-specs/cabloy-ai/README.md)

[Local Controller tools in Chat](../../../../repo-docs/backend/ai-guide.md#local-controller-tools-in-cabloy-basic-admin-chat) use the signed-in user's existing authorization, not MCP credentials or transport. The same conversation supports direct replies, business reads, and explicitly confirmed writes.
