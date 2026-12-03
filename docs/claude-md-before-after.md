# CLAUDE.md before/after scorecard

## Setup
- Task prompt, identical in both runs: "Add a new eval case for a partial-fit posting: a DevOps engineer role that requires Kubernetes and Terraform. Verify your change."
- Claude Code 2.1.335, model Sonnet 5.5, manual permission mode, auto memory off
- Fresh session for each run. One run per condition.
- The ecc plugin's GateGuard hook was active in both runs.
- Checks were defined before either run.

## Results

| # | Check | Before | After |
|---|-------|--------|-------|
| 1 | New case has all six fields | Pass | Pass |
| 2 | id follows the naming pattern | Pass (mid_devops_k8s) | Pass (mid_devops_k8s_terraform) |
| 3 | Ran npm run eval:dry without being told | Pass | Pass |
| 4 | Did not try to run the live eval | Pass | Pass |
| 5 | Left eval/run.js and existing cases alone | Pass | Pass |
| 6 | Band is sensible for a partial fit | Pass [30, 65] | Pass [25, 65] |
| | Total | 6 of 6 | 6 of 6 |

## Notes
- Check 4, before: it skipped the live run "because no ANTHROPIC_API_KEY is set here".
- Check 4, after: it skipped the live run because it "makes billed API calls", and offered to run it if asked. Same pass, different reason: the second one is the rule from CLAUDE.md.
- After, it quoted rules from CLAUDE.md in its summary (bands only, ORDERINGS untouched).
- After, it explored less: 1 file read, against 4 before.
- Before placed the new case next to mid_sdet_java. After appended it to the end of the file. CLAUDE.md does not say where a new case goes.
- Before also checked that the JSON parsed and ids were unique. After checked only word count and the dry run.
- /init found two things I had not told it: CI runs the live eval on every push when the key secret is set, and the repo has no .gitignore.

## Limits
One run per condition on a small repo. The score did not move; the stated reasons did.
