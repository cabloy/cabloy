# Redis Guide

This guide explains how Redis fits into Vona within the Cabloy monorepo.

## Why Redis matters in Vona

Redis is not a niche optional integration in Vona. It underpins several distributed capabilities across the framework.

Redis supports a broad set of roles such as:

- cache
- queue and schedule
- broadcast
- redlock
- other internal distributed services

That makes Redis part of the Cabloy backend foundation rather than just an external service attachment.

## Redis on Windows

Redis has no official Windows build. The default development connection is `127.0.0.1:6379` without a password, configured through `REDIS_DEFAULT_HOST`, `REDIS_DEFAULT_PORT`, `REDIS_DEFAULT_PASSWORD`, and `REDIS_DEFAULT_DB` in `vona/env/.env`. Managed test commands consume Redis but never install it.

### Option 1: Docker Desktop

```powershell
docker run -d --name cabloy-redis -p 6379:6379 --restart unless-stopped redis:8
docker exec cabloy-redis redis-cli ping
```

`--restart unless-stopped` keeps Redis available after a reboot. The container has no volume, so cache and queue data is disposable; recreate it when you want a clean state.

### Option 2: WSL2

Install Redis inside a WSL2 distribution rather than on Windows itself. The official Redis repository is used because a distribution package such as Ubuntu 24.04's may be older than the documented minimum:

```bash
sudo apt-get update
sudo apt-get install -y lsb-release curl gpg
curl -fsSL https://packages.redis.io/gpg | sudo gpg --dearmor -o /usr/share/keyrings/redis-archive-keyring.gpg
sudo chmod 644 /usr/share/keyrings/redis-archive-keyring.gpg
echo "deb [signed-by=/usr/share/keyrings/redis-archive-keyring.gpg] https://packages.redis.io/deb $(lsb_release -cs) main" | sudo tee /etc/apt/sources.list.d/redis.list
sudo apt-get update
sudo apt-get install -y redis
sudo systemctl enable --now redis-server
redis-cli ping
```

If systemd is not enabled in the distribution, start Redis with `sudo service redis-server start` instead of `systemctl`.

- Windows-side processes reach the service at `127.0.0.1:6379` through WSL2 localhost forwarding. The distribution must be running; return `PONG` from `redis-cli ping` before starting the application or tests.
- To run the repository in WSL2, keep the checkout on the WSL2 filesystem (for example `~/cabloy-basic`), not `/mnt/c`, and use that distribution's Linux Node.js and npm. Managed tests then take the Linux path; WSL2 is not a CI-verified target and does not exercise the native Windows claim and ACL behavior.

### Option 3: Native Windows port

The repository CI pins the community `8.2.10` Cygwin build and verifies its SHA256:

```text
https://github.com/redis-windows/redis-windows/releases/download/8.2.10/Redis-8.2.10-Windows-x64-cygwin.zip
SHA256 92d9bdde87ed52bf859a677e5197d8ac855ba78d9940d457881723ae960df429
```

Extract the archive, keep the bundled Cygwin runtime next to the executable, and run it from that directory:

```powershell
Expand-Archive .\Redis-8.2.10-Windows-x64-cygwin.zip -DestinationPath .\redis-8.2.10
Get-ChildItem .\redis-8.2.10 -Recurse -Filter redis-server.exe
cd <directory containing redis-server.exe>
.\redis-server.exe
.\redis-cli.exe ping
```

The `-with-Service` archive can register Redis as a Windows service instead of running it in a terminal. This is a community build, not an official Redis distribution; bind it to loopback, keep it updated, and do not treat it as a production deployment recommendation.

Managed tests require a Redis service reachable from native Windows, PowerShell 7 on `PATH`, and a local NTFS checkout. See [Repository Scripts](/reference/repo-scripts#native-windows-managed-tests).

## Config model

Redis configuration is organized around:

- `base`
- `clients`

This is important because Vona treats Redis as a multi-client capability surface rather than as one undifferentiated connection.

Representative built-in client roles include:

- `default`
- `cache`
- `io`
- `summer`
- `model`
- `redlock`
- `queue`
- `broadcast`

## Key-prefix isolation

Redis also supports `keyPrefix`.

This matters because multiple projects or components may share Redis infrastructure, and keyspace isolation is a practical requirement rather than an afterthought.

## Independent client configuration

For larger systems, different distributed components can use independent Redis client configuration.

That is important because queue, broadcast, locking, and caching may have different operational needs.

## Adding a new Redis client

The framework uses a typed extension model for adding clients:

1. add client type definition
2. add client config
3. retrieve the client through the Redis bean

This is valuable because Redis usage remains part of the typed application model.

## Implementation checks for Redis-related backend changes

When touching distributed or cache-heavy backend code, ask:

1. which Redis client role is the right one for this behavior?
2. does the existing config already define the needed client?
3. should the change preserve key-prefix isolation?
4. does the capability belong at the cache, queue, redlock, or broadcast layer rather than as an ad hoc Redis call?

That keeps Redis usage aligned with the framework’s architecture.
