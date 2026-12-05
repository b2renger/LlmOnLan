# DSH_02_PLAN: the coding agent from dsh 0.1.7-rc.2 to 0.2.2-rc.5

**Status: proposed, 2026-12-05 (night n° 27).** Written on the owner's yes of 2026-12-04 16:57 ("read the 0.2.x
releases and write a plan, no code"). Building it needs the owner's yes.

## Why

LOL Vibe's coding agent is dsh **0.1.7-rc.2** (`shell/src/main/studio.ts` `DSH_VERSION`). dsh's `next` tag is
**0.2.2-rc.5** (2026-12-04); `alpha` is 0.2.3-alpha.3. Nothing in 0.2.2 is needed today: the reason to move is to stay
on a maintained line before 0.2.3 changes more (its file editing becomes `apply_patch`). This plan says what a move
costs, so it can be done in one session when the owner wants it.

## What was read

Both tags' source, cloned into the session's scratch folder (`deepseek-ai/deepseek-harness`, `dsh-v0.1.7-rc.2` and
`dsh-v0.2.2-rc.5`), against every point where `studio.ts` touches dsh. Not run: no 0.2.2 was installed.

| LOL Vibe uses | 0.2.2-rc.5 |
|---|---|
| `--profile sdk` = the base and `sdk-app` bundles | the same (`util/official-bundles/src/bundles.ts:20`) |
| The SDK: `initialize`, `session/prompt`, `session.event`, `session.status` | the same names; `initialize` gains two **optional** fields, `approvalRequests` and `capabilities.userQuestions` (`sdk/protocol/src/types.ts:18-33`). Left out, dsh sends LOL no request; a prompt may now carry an inline picture |
| The provider (`llm-pi-ai`: `openai-completions`, `baseURL`, `apiKeyEnv`, `retryPolicy`, a model's `contextWindow` and `input`) | the same schema and retry codes |
| `agent-default-model`, `skill-filesystem` (`includeDefaultRoots`, `customSkillDirs`) | the same |
| `DSH_HOME`, `DSH_AGENTS_HOME`, `DSH_TELEMETRY_DISABLED`, `DSH_MAX_TOKENS_AS_SUCCESS` | all still read |
| The file tools `read`, `write`, `edit`, `glob`, `grep`, `read_image` (the fence's matcher) | the same; `apply_patch` exists but is off (`bundle/base/cordis.patch.yml`, `tool-fs` `applyPatch: false`) |
| The Windows sandbox (`sandbox-windows-acl`) | still there |
| The fence's plugin `@deepseek-ai/dsh-hooks-claude-code` | **no longer installed with dsh**: a dev-dependency of the CLI now (`apps/cli/package.json`), moved to `packages/experimental/`; published separately (`next` 0.2.2-rc.5) |
| The MCP client (the Computer's tools) | still a dependency |
| Node | `engines` `>=24.9.0`; the runtime's Node is 24.23.0 |
| 25 plugin ids turned off by the patch (`buildPatch` `off`) | 23 the same; `tool-subagent-list-agents` gone; `tool-ralph` moved to an experimental bundle |

**Twenty-one plugins are new in the base and SDK bundles, and twenty are on by default** (no `disabled:`; only
`tool-executor-ptc` is off). Those that matter:
- **`tool-working-directory`** gives the model `working_directory` with a `cd` that accepts any existing folder
  (`session/working-directory/src/index.ts:188`, no bound). In 0.2.2 the hooks bridge sets `CLAUDE_PROJECT_DIR` to
  `config.projectDir ?? workdir`, the session's **current** folder (`experimental/hooks-claude-code/src/index.ts:151-156`),
  and LOL Vibe's patch passes no `projectDir`: **after a `cd`, the fence's root would follow the model out of the
  project.** It must be off, and the hooks config must name the project.
- `tool-ask-user` (`ask_user_question`): without the host capability, dsh answers it in-process; what that does in
  the SDK profile is not read. Off.
- `tool-agent-team` and `agent-team` (teams of agents: more requests on the person's one seat, as subagents were): off.
- `web-deepseek-api` (DeepSeek's cloud search and fetch): inert while `web` is off, but **off by name**, as the local
  rule wants. `otel` (OTLP exporters), `remote-access` (peers' access): off.
- `tool-schedule`/`schedule` (LOL Vibe schedules its own), `tool-office`/`office-kit` (it reads and writes documents
  outside the fence's matcher), `present`, `file-upload`, `connection`, `workspace`, `deliverable-file-references`,
  `file-reference-local`, `time-context`: each read before the bump; off unless a reason keeps it.
- `tool-executor-native` is how tools run: kept.

## Steps (one session, about S–M)

1. `shell/dsh/package.json`: dsh `0.2.2-rc.5` and `@deepseek-ai/dsh-hooks-claude-code` `0.2.2-rc.5` as its own
   dependency; the lockfile regenerated; `build-runtime.mjs` unchanged (Node 24.23.0 meets `>=24.9.0`).
2. `studio.ts` `buildPatch`: the new ids above in `off` (keeping the two gone ones harmless), and `projectDir` (the
   project folder) in the hooks config. `DSH_VERSION`.
3. A unit test that the patch turns off every id the bundles of the pinned version enable and LOL Vibe does not use:
   the list read from the installed runtime's `cordis.patch.yml`, so the next bump fails a test instead of enabling a
   tool unseen.
4. The fence's tests (`shell/test/unit.js` studio), and one new: a `working_directory` call never reaches the model
   (the tool is not offered), and a `cd` outside cannot move the fence's root.
5. In scratch: the runtime built (`build-dsh-runtime.yml`'s dry run on every platform), the coding agent's five tasks
   × 3 on Qwen3.6 and gemma4:26b against 0.1.7-rc.2 (`docs/spike/ide/run.js`), the harness's `k24-*`, and the
   Computer's MCP tools (`k19-mcp-tools`).

## Not in this plan

0.2.3-alpha (its `apply_patch` editing needs the fence to read paths inside a patch); `approvalRequests` and
`userQuestions` (LOL Vibe answering dsh's questions in its own window: a feature, its own plan); inline pictures in a
prompt (PICTURE_TO_PAGE uses `refs/` and `read_image` today).

## Question for the owner

Build it now, or wait for a dsh 0.2.x without the `rc` (dsh's README calls the line a developer preview with
compatibility-breaking changes)? Recommended: wait for 0.2.2's release, then build it in one session.
