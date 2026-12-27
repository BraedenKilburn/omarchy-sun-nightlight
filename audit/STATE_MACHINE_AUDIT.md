# State machine audit

Audited 2026-12-26 at commit `8d3d1e3`, depth `standard`. Checked against the installed systemd 262, uwsm 0.27.2,
hyprsunset 0.4.0 (source read at tag `v0.4.0`) and Omarchy's shell and scripts.

**All seven findings are now fixed.** The findings below describe the code at that commit, and their line numbers refer
to it.

## Resolution

| Finding | Fix | Checked by |
|---|---|---|
| F1, F2 | `After=wayland-session-waitenv.service` in both units | Throwaway units in this machine's systemd: without `After=` the unit was skipped, with it the unit ran. Then two real logins on 2026-12-26: neither unit was skipped |
| F3 | More than one day or night profile is refused with a clear message, and the file is left alone | Two tests in `config_tests.blood` |
| F4 | The link is followed before writing | A test in `main_tests.blood`, and the built program: the link and the file's mode were kept |
| F5 | The watcher also refreshes after each quiet minute | The real unit under systemd, with a 4 second wait and a stand-in for the refresh command |
| F6 | A failed restart puts the old file back, so the next run tries again | A test in `main_tests.blood`, and the built program with a failing `systemctl` |
| F7 | The README explains how to recover | Reading |

One gap is left in F6: if the program is killed in the moment between writing the file and asking for the restart, that
restart isn't retried until the times next change or hyprsunset restarts, as it does at login.

## TL;DR

Five machines, seven confirmed findings: 2 high, 3 medium, 2 low. The top three were:

1. **At login, the schedule isn't updated (F1).** `sun-nightlight.service` runs before `WAYLAND_DISPLAY` exists, so
   systemd skips it. A computer that is off at noon every day never updates its schedule.
2. **At login, the icon watcher isn't started (F2).** The cause is the same, and it stays off for the whole session.
3. **Extra night profiles lose their times (F3).** Every profile with a `temperature` is set to sunset.

This machine hadn't logged in since the units were installed, so F1 and F2 hadn't happened here yet.

## Inventory

| Machine | Location | State | Representable / intended | Risk | Modelled |
|---|---|---|---|---|---|
| Login startup | `systemd/*.service`, `systemd/*.timer` | environment ready, timer, two services, target, hyprsunset | 42 states reached before the first violation / 17 with the fix | High | Yes |
| Icon and hyprsunset's owner | `sun-nightlight-icon.service:10`, `single.conf:4` | who started hyprsunset, screen, icon, refresh pending | 16 / 12 (a wrong icon with no refresh coming is unintended) | Medium | Yes |
| Schedule update | `main.blood:22-55` | right times, times in the file, times hyprsunset loaded | the last two can differ with no record of it | Medium | Yes |
| Config parser | `config.blood:24-54` | `time_line`, `is_day`, `is_night` | 8 / 6 (never both day and night) | Medium | No, tested directly |
| Manual toggle against the schedule | `sun-nightlight.timer:7` | screen, schedule | 4 / 4 | Low, resets are documented in the README | No |

## Findings

### F1. High, confirmed: the login run is skipped

- **Evidence:** `systemd/sun-nightlight.service:3-4` has `ConditionEnvironment=WAYLAND_DISPLAY` but no `After=` on
  whatever sets it. `README.md` says the program "also runs at login".
- **Scenario:** Shut down in the evening and log in the next evening. systemd runs the job as soon as the session
  starts, finds no `WAYLAND_DISPLAY`, and skips it. If noon was missed, the timer (`Persistent=true`) fires at that same
  moment, so its run is skipped too. The next chance is noon, if the computer is on or asleep then. Without that, the
  schedule drifts further from the real times each day.
- **How it was checked:** Not seen for this unit, which had not been through a login at the time. In this boot's journal:

  | Seconds after boot | Event |
  |---|---|
  | 55.066 | `bt-agent.service` and `omarchy-asahi-mic.service` start. They are also wanted by the target with no order after the compositor |
  | 55.762 | `omarchy-clock-resync.service` is skipped: "unmet condition check ConditionEnvironment=WAYLAND_DISPLAY" |
  | 56.273 | Hyprland is ready |
  | 56.562 | `graphical-session.target` is reached |

- **Why:** "Environment ready" is a state the units test but don't wait for. A failed condition is final, not a retry.
- **Fix:** Add `After=wayland-session-waitenv.service`. Omarchy's `omarchy-sleep-lock.service` does this for the same
  reason, and its comment explains it. The existing `Before=hyprsunset.service` still holds.

### F2. High, confirmed: the icon watcher never starts at login

- **Evidence:** `systemd/sun-nightlight-icon.service:4-6`. Same missing order, checked the same way as F1.
- **Scenario:** Log in during the day. The watcher is skipped. At sunset the screen turns warm and the bar icon still
  says off. `Restart=always` doesn't help, because it doesn't apply to a skipped start.
- **Fix:** Add `After=wayland-session-waitenv.service` here too.

### F3. Medium, confirmed: extra night profiles all move to sunset

- **Evidence:** `config.blood:43-50` rewrites the time of every matching profile, not one.
- **Scenario:** Add a third profile, `time = 23:00` with `temperature = 3000`, for late evening. The next run changes
  23:00 to sunset. Two profiles then start at the same minute, and the 23:00 setting is gone. The README promises that
  only "the two `time` lines" change.
- **How it was checked:** A test in a scratch copy, with day, 20:00 and 23:00 profiles, gave 16:35 for both nights.
- **Why:** `is_day` and `is_night` describe a kind of profile, but the code treats them as naming the one to change.
- **Fix:** Fail with a clear message when there is more than one day or night profile, or change only the first of each.
  Failing is safer, since the first in the file may not be the one meant.

### F4. Medium, confirmed: a symlinked config is replaced by a file

- **Evidence:** `main.blood:45`. `std.sys.write_text` replaces the path instead of writing through the link.
- **Scenario:** `~/.config/hypr/hyprsunset.conf` is a symlink into a dotfiles repo. After the first change it is an
  ordinary file, and edits in the repo no longer do anything.
- **How it was checked:** Ran the built program against a scratch home. The link became a regular file, its mode went
  from 0644 to 0600, and the linked file kept its old times.
- **Fix:** Resolve the link and write to its target, keeping the file's mode.

### F5. Medium, confirmed: no icon updates when hyprsunset runs outside its service

- **Evidence:** `sun-nightlight-icon.service:10` follows only `hyprsunset.service`'s journal.
  `/usr/share/omarchy/bin/omarchy-restart-app` kills hyprsunset and starts a copy outside the service, with its output
  sent to `/dev/null`.
- **Scenario:** Run `omarchy restart hyprsunset` in the afternoon. The service's copy exits cleanly, so
  `Restart=on-failure` leaves it stopped. At sunset the screen turns warm, but the watcher hears nothing and the icon
  stays off. This lasts until the times change at a noon run, or a login.
- **Fix:** Have the watcher also refresh at least once a minute, for example with bash's `read -t 60`. That limits a wrong
  icon to about a minute, whoever started hyprsunset.
- **Avoid:** Setting `Restart=always` on hyprsunset looks simpler, but the two copies could then start together. From
  hyprsunset's source, the losing copy can replace the control socket before it exits, which would break the toggle.

### F6. Low, confirmed: a failed restart is never retried

- **Evidence:** `main.blood:44-53`. The file is written first, and "file already right" is taken to mean "hyprsunset
  has it".
- **Scenario:** The write works and `systemctl restart` fails. The next run reports "unchanged" and succeeds, while
  hyprsunset still has the old times. It usually clears up when the times next change, often a day later.
- **How it was checked:** Ran the built program twice with a `systemctl` that fails. The first run exited 1, the second
  printed "unchanged", exited 0 and didn't call `systemctl`.
- **Fix:** Put the old text back if the restart fails. To cover the program being killed between the two steps as well,
  restart whenever the file is newer than hyprsunset's start time.

### F7. Low, confirmed by reading: Omarchy's config reset turns the schedule off quietly

- **Evidence:** `omarchy refresh hyprsunset` installs Omarchy's default file, which has only a day profile.
  `config.blood:56` then fails with `Missing.Night`.
- **Scenario:** After that command, Night Light no longer comes on at sunset, and every run fails. The only sign is in
  the journal.
- **Fix:** Mention it in the README, with the `cp` from install step 3 as the way back.

## Proposed machines

Login startup (F1, F2):

```mermaid
stateDiagram-v2
    [*] --> Waiting
    Waiting --> EnvironmentReady: waitenv finishes
    EnvironmentReady --> ScheduleUpdated: sun-nightlight runs
    EnvironmentReady --> IconWatched: icon watcher starts
    ScheduleUpdated --> SessionReady
    IconWatched --> SessionReady
    SessionReady --> HyprsunsetRunning
```

Schedule update (F6):

```mermaid
stateDiagram-v2
    [*] --> Applied
    Applied --> RestartOwed: times changed, file written
    RestartOwed --> Applied: restart accepted
    RestartOwed --> RestartOwed: restart failed, next run tries again
```

## TLA+ results

All results are from everystate 0.4.14. Java isn't installed, so nothing was cross-checked with TLC. Each failing trace
was compared with the code and makes sense. The plain configurations model commit `8d3d1e3`, and the `_fixed` ones model
the code now.

| Model | Configuration | Bounds | Outcome | Distinct states |
|---|---|---|---|---|
| [LoginStart](tla/LoginStart.tla) | `LoginStart` | One login | `ScheduleUpdatedAtLogin` violated | 42 at stop |
| | `LoginStart_icon` | One login | `IconWatched` violated | 43 at stop |
| | `LoginStart_fixed` | One login | Passed | 17, complete |
| [ScheduleUpdate](tla/ScheduleUpdate.tla) | `ScheduleUpdate` | 3 schedules | `SuccessMeansApplied` violated | 28 at stop |
| | `ScheduleUpdate_fixed` | 3 schedules | Passed | 42, complete |
| [IconSync](tla/IconSync.tla) | `IconSync` | 5 events | `IconCatchesUp` violated | 105, complete |
| | `IconSync_fixed` | 5 events | Passed | 111, complete |

`IconCatchesUp` is a liveness property: once events stop, the icon ends up right. It assumes that a refresh which is due
does happen (weak fairness). `ScheduleUpdate` doesn't model the F6 gap described under Resolution.

The failing traces in plain words:

- **LoginStart:** the timer and both services run before the compositor sets `WAYLAND_DISPLAY`. hyprsunset then starts
  with the old schedule and no watcher.
- **ScheduleUpdate:** write the file, fail to restart, run again, report success with the old schedule still loaded.
- **IconSync:** hyprsunset is restarted outside its service, the sun sets, the screen is warm and the icon stays off.

To run one again: `npx everystate -config LoginStart.cfg LoginStart.tla` in `audit/tla`.

## Not covered

- **A cold boot.** The F1 and F2 fixes were confirmed by logging out and in, which keeps the same systemd user manager
  running. A restart starts a new one.
- **Solar maths.** Its existing tests pass, but the days when polar day or night begins and ends weren't checked.
- **Bugs inside hyprsunset, Omarchy or systemd.** Their code was read only where this project depends on it.
- **`docs/demo.ts`**, which only draws the README animation.
