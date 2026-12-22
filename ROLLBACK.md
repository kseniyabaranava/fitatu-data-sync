# Isolated rollback

Record the candidate SHA and check links in the owning issue. Review action revisions, read-only permissions and dependency changes before accepting an update. Pattern checks can miss private content. Inspect the diff and history manually.

1. Pause writes in the test environment. Keep a separate copy of the synthetic state and its checksum.
2. Restore the baseline in a fresh directory with `git worktree add --detach ../restore-fitatu a9155b1`. Keep the candidate available for comparison.
3. Run `node --test tests/*.test.cjs` in the restored copy. Compare saved state and replay output with the original fixture. Stop on any difference.
4. Keep the day ledger and cursor together. Rebuild offline and compare all report periods before resuming the schedule. Live sessions and notification delivery remain separate checks.

A passing rehearsal does not authorize deployment. Keep the release on hold until the remaining integration checks and owner decision are recorded.
