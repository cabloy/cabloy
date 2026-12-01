# Cabloy AI Live-Provider Chat Qualification

This maintainer procedure qualifies the built-in Chat's short-request path against a configured live provider in Cabloy Basic. Routine regressions use synthetic data and mock or test transports. See [Repository Scripts](../../repo-docs/reference/repo-scripts.md) for the managed isolated test entrypoint and paired frontend builds.

Real requests require separate authorization and may incur provider charges. After preparing the affected SSR/REST artifacts and configuring the server's [AI deployment defaults](../../repo-docs/ai/ai-providers-and-models.md#configure-a-deployment), run only the opted-in qualification file:

```sh
CABLOY_AI_LIVE_VERIFY=1 npm run test -- -- --ci src/suite-vendor/a-test/modules/test-ai/test/live.test.ts
```

This managed backend test starts its own isolated Vona application and HTTP listener, temporarily saves the environment-selected real provider/model and default-scene override in that run's database, then asynchronously runs the existing browser runner against Vona integrated SSR. It sends one public short prompt with no tools, fixture history, or separate title request, a 64-token output cap, a 30-second provider timeout and zero SDK/browser retries. It checks native SSE, completed history, private SSR reload/hydration and same-key replay, then removes the owned account, conversations and temporary configuration. No Zova development server, development database reset, environment edit or executable HTTP setup endpoint is required.

The test reads already-loaded test-runtime `AI_*` defaults; it does not import dev-only environment layers or qualify an existing deployment's instance overrides. It accepts the built-in `openai`, `anthropic` and `openaiCompatible` factory names, with the environment model's provider alias unset or `default`. Normal test configuration still uses the mock, and both live files skip without the opt-in. Select only this backend file when opting in because it temporarily owns the isolated instance's default scene; do not run the live browser spec independently or combine it with mock chat scenarios.

The real API key is temporarily persisted as plaintext in the isolated provider override, consistent with the [credential contract](../../repo-docs/ai/ai-providers-and-models.md#credentials). Browser traces, videos and screenshots are disabled. Cleanup is attempted in `finally`; a failed managed run can retain its owned resources for inspection, so inspect and resolve any cleanup failure rather than assuming credentials or fixtures were removed. Short replies may contain only one text delta; that establishes stream interoperability, not multi-chunk long-response performance or billing correctness.
