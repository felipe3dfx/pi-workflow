# #480 implementation evidence

## Scope and environment

- Ticket: #480, the parent steers a running child; branch `480`, based on `35ab232`. Code under test: `609e31a`, the parent branch `477` with #481 integrated.
- Specification: [parent-steer](parent-steer.md), sections "`steer_child`", "Guidance", "Structural decisions" and "Documentation". Undelivered Steers belong to #481 and are not covered here.
- Host: Linux, Node v26, installed Pi 1.11.0 on PATH, installed `pi-claude-bridge` 0.13.3, model `claude-bridge/claude-haiku-4-5` at thinking `low`. No macOS run was made.

## Live runs

Both tests are in `test/parent-steer-pi.test.mjs` and use temporary agent directories and repositories. The Claude Bridge test calls the real API and is opt-in:

```bash
PI_WORKFLOW_BRIDGE_LIVE=1 npm test -- test/parent-steer-pi.test.mjs
```

| Scenario | Observed result |
| --- | --- |
| Real Pi child on a scripted local model: two Steers from the parent through `steer_child` and one from the operator between them, sent during the child's first model call | Passed. The child's last model request holds the task, the tool result, then the three Steers in the order sent; the child completed |
| Child on the installed Claude Bridge, packaged worker Contract: told to run `sleep 10` and write `ALPHA`, then steered during the `sleep` to write `BRAVO` instead | Passed. `answer.txt` holds `BRAVO` and the child reported this result after the change |

Output of the Claude Bridge run:

```text
Pi 1.11.0, pi-claude-bridge 0.13.3, claude-bridge/claude-haiku-4-5: completed; {"verdict":"done","reason":"Wrote BRAVO to answer.txt after sleep 10 completed","files_changed":["answer.txt: wrote BRAVO"],"validation":["sleep 10 executed successfully","answer.txt contains BRAVO"],"left_undone":[]}
```

## Open gaps

- In the Claude Bridge run the Steer arrived before the child's first `report_result`. No live run covers a child that reports, receives a Steer and reports again; the Contracts ask for it and `report_result` keeps the last call.
- `npm run check` on the final head belongs to the publication gate.
