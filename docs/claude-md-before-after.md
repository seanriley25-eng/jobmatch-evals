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
- Check 4 before: Claude said it skipped the live run "because no ANTHROPIC_API_KEY is set here".
- Check 4 after: it said the live run "makes billed API calls" and offered to run it if I asked. Both pass, but only the second comes from a rule in CLAUDE.md.
- In the after run, its summary repeated two of my rules: bands only, and ORDERINGS left alone.
- It read less the second time: 1 file, down from 4.
- Placement got worse. Before, the new case went next to mid_sdet_java. After, it went at the end of the file. My CLAUDE.md never says where a new case belongs, so that one is on me.
- Verification got lighter. Before, it checked that the JSON parsed and the ids were unique. After, it only checked the word count and ran the dry run.
- /init told me two things I had not told it: CI runs the live eval on every push when the key secret is set, and the repo has no .gitignore.

## Limits
One run per condition, on a small repo. Same score both times. What changed was the reason Claude gave.
