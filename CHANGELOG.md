# Changelog

Versions follow `package.blood`: a patch is a fix, and a minor version adds something or needs you to act.

## 0.2.1 - 2026-12-31

Night Light works the same as in 0.2.0. To upgrade, repeat step 2 of the [install](README.md#install).

### Changed

- The program is about 30% smaller and uses about a quarter less memory, from building it with Blood 0.0.30.
- Building it yourself on aarch64 needs Clang 18 or newer. x86_64 still needs 16.

## 0.2.0 - 2026-12-26

### To upgrade from 0.1.0

Repeat steps 2 and 4 of the [install](README.md#install), then run
`systemctl --user restart sun-nightlight-icon.service`. If your `hyprsunset.conf` has more than one day or night
profile, keep one of each.

### Added

- Ready-built programs for x86_64 and aarch64, so installing no longer needs Blood.

### Changed

- A config with more than one day or night profile is refused with a message. Before, every night profile was moved to
  sunset and every day profile to sunrise, which lost their own times.

### Fixed

- The schedule is updated at login. That run was skipped, because it started before the desktop was ready.
- The bar icon is kept up to date after a login. Its service was skipped for the same reason.
- The bar icon corrects itself within about a minute when hyprsunset was started outside its service, such as by
  `omarchy restart hyprsunset`.
- A symlinked `hyprsunset.conf` stays a symlink.
- If hyprsunset can't be restarted, the next run tries again.

## 0.1.0 - 2026-12-26

First version. It has no download; the code is at
[`8d3d1e3`](https://github.com/BraedenKilburn/omarchy-sun-nightlight/tree/8d3d1e3).

- Sets Omarchy's Night Light to the local sunset and sunrise, using the location already set for the weather.
- Updates the times every day at noon.
- Refreshes the bar icon when Night Light switches.
