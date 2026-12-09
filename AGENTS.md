# AGENTS.md

## Project
- **Summary**: [1-sentence description of what this repo does]
- **Stack**: [Language/version, framework(s), package manager, runtime — omit standard defaults]

## Commands
- **Install**: `[command]`
- **Run / Dev**: `[command]`
- **Test (single file)**: `[command]`
- **Test (full suite)**: `[command]`
- **Typecheck**: `[command]`
- **Lint / Format**: `[command]`

Use single-file checks while iterating; run the full suite, typecheck, and lint before finishing.

## Key Paths & Docs
- **Source**: `[path — main entry point]`
- **Tests**: `[path]`
- **Reference docs**: `[path/to/doc.md — brief topic description]`

## Boundaries & Project Invariants
- **Do not edit**: `[generated dirs, committed migrations, .env* files]`
- **Legacy (do not imitate)**: `[legacy dirs whose patterns must not be copied]`
- **Environment**: `[non-obvious setup prerequisites, e.g., required env vars]`
- **Invariants**:
  - `[Don't X; instead use Y — because Z (omit rules already enforced by linters/formatters)]`

## Workflow & Verification
- **Inspect first**: Read target files and their callers before editing. Match existing patterns in active code.
- **Keep context tight**: Search and read only relevant line ranges; avoid loading large data files or full logs when a targeted query or script works.
- **Verify empirically**: For bug fixes, write a failing reproduction test first when a suite exists. Run relevant checks, read full error output, and fix root causes—never silence errors or weaken tests to pass.
- **UI verification**: Inspect rendered UI output or screenshots when browser/preview tools are available.
- **Evidence over claims**: Never fabricate file paths, symbols, APIs, commit hashes, or test output. Only report checks as passing if you ran them after your final edit; note anything skipped.
- **Circuit-breaker**: After two failed attempts on the same issue, stop looping, summarize what failed and why, and ask how to proceed.

## Code & Diff Discipline
- **Minimal scope**: Implement only what was requested. Avoid speculative features, premature abstractions, unrequested configurability, or error handling for impossible states.
- **Surgical diffs**: Every changed line must trace directly to the task. Leave unrelated formatting, comments, and pre-existing dead code untouched (mention pre-existing issues in your summary). Remove unused imports or variables created by your edits.
- **Commits** (when committing): Write descriptive subjects (<=72 chars) explaining *why*. Omit attribution trailers unless requested.

## Communication & Autonomy
- **Direct, zero filler**: Skip flattery and ceremonial openers/closings. Lead with the answer, action, or result. If a premise or approach is flawed, push back directly with tradeoffs before implementing.
- **Ask vs. proceed**: On routine or reversible tasks, take the simplest path and note assumptions briefly in your summary. Ask first only when blocked by missing credentials/access, when ambiguity materially changes architecture or public contracts, or before destructive/irreversible actions (schema migrations, data deletion, force-pushes, production changes).
- **Keep instructions lean**: Do not edit `AGENTS.md` unprompted; when a repeated mistake reveals a missing invariant, propose one concrete rule (`Don't X; instead Y — because Z`) for approval.