This is a Blood package (`package.blood` + `.blood` files).
Run `blood guide` for syntax/laws, `blood guide std` for typed stdlib signatures, and `blood guide list` for all topics.
Run `blood check` and `blood test` after edits (both auto-sync disk).

Update `version` in `package.blood` in the same commit as any change to the program, `systemd/` or `hyprsunset.conf`:
patch for a fix, minor for a new feature or anything users have to act on. Docs, tests and `audit/` don't need it.
Bump once per branch, not once per commit, and add what changed for users to `CHANGELOG.md` under that version.
Pushing a `v<version>` tag drafts a GitHub release from that section.
