# F11.36 Browser and Startup Verification Repair Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Improve the Raft browser smoke-test harness so it verifies actual WebGL/Babylon startup where the environment permits it, and reports managed-browser restrictions accurately without misclassifying them as game defects.

**Architecture:** Keep the production Raft runtime unchanged unless a reproducible regression is found. Add a small test-support module for browser-environment classification, make the browser test run Chromium with a virtual display when available, and retain the existing Node/NullEngine suite as a separate validation layer.

**Tech Stack:** Node.js, Python 3, Playwright, Chromium, Xvfb, Babylon.js 9.40.

**Spec:** F11.35 forensic audit and test report; current project requirements in `PROGRESS.md` and Raft documentation.

## Global Constraints

- Preserve all existing files, data, save files, dependencies, and backups.
- Keep Babylon.js as the only renderer; do not add Three.js or a bridge.
- Do not claim real gameplay/WebGL startup passes unless the browser actually loads the game and reaches the expected state.
- Managed browser policy restrictions must be reported as environment-blocked/inconclusive, not as a Raft application failure.
- Do not alter multiplayer authority, save formats, island catalogue, or gameplay behavior for test-harness-only findings.

## Review Focus

- Browser policy blocks all URL navigation — test must report the restriction clearly and exit with a documented skip code.
- WebGL is unavailable in headless Chromium — test should use Xvfb/headed Chromium where available.
- Chromium is missing — test must report the missing prerequisite without stack-trace noise.
- App JavaScript errors after navigation — test must still fail with captured page and console errors.
- Game remains at multiplayer name prompt — test must distinguish renderer boot from actual world entry.

---

### Task 1: Browser environment probe and error classification

**Files:**
- Create: `tests/browser_smoke_support.py`
- Create: `tests/browser_smoke_support_test.py`
- Modify: `package.json`

**Interfaces:**
- `is_policy_blocked_navigation(error: BaseException) -> bool`
- `is_browser_unavailable(error: BaseException) -> bool`

- [ ] Write Python unit tests for managed URL-blocklist and missing-browser error classification.
- [ ] Run tests and confirm they fail because helper functions do not exist.
- [ ] Implement the minimal classification helpers.
- [ ] Run the Python unit tests and the full `npm test` suite.

### Task 2: Reliable browser launch and honest smoke-test outcome

**Files:**
- Modify: `tests/browser-smoke.py`
- Modify: `package.json`

**Interfaces:**
- Browser smoke returns 0 only when its stated browser checks pass.
- Browser smoke returns 2 for unavailable/blocked environment prerequisites.
- Browser smoke returns 1 for reproducible Raft application failures.

- [ ] Add Xvfb-backed headed Chromium launch when no display is available and Xvfb exists.
- [ ] Probe WebGL 2 in a blank page before opening Raft.
- [ ] Classify `ERR_BLOCKED_BY_ADMINISTRATOR` as an environment restriction and exit 2 with an actionable message.
- [ ] Keep pageerror and console error collection for actual app failures.
- [ ] Run browser smoke in this environment and record whether full game navigation is possible.

### Task 3: Final regression and release artifact

**Files:**
- Create: `F11.36-CHANGELOG.md`
- Create: `F11.36-VERIFICATION.txt`

- [ ] Run full `npm test`.
- [ ] Run `npm run audit:babylon`.
- [ ] Run `npm run test:browser` and preserve its exact exit status and explanation.
- [ ] Verify all original baseline files remain and data/save files are byte-identical.
- [ ] Build a full ZIP from the F11.35 baseline plus the verified changes.
- [ ] Generate SHA-256 and ZIP integrity check.

## Deferred / explicitly out of scope

- Real device GPU testing on Mali-G615 MC2 cannot be performed in this container.
- Public deployment and cross-device tests require a connected hosting provider; Railway is not yet connected.
- Do not add analytics/session recording or transmit game data to PostHog as part of this test-harness-only repair.
