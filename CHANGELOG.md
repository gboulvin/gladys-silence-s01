# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Fixed

- An error of Gladys right after the connection (restart, too many requests) no longer stops the integration.

## [1.1.0] - 2026-12-04

### Added

- Silence S01 integration: one read-only device per scooter (battery level, range, battery temperature, odometer, speed, charging, alarm, status), read from the Silence Connected cloud.
- Scene triggers: charging started, charging finished, alarm triggered, battery low.
- Scene action: refresh the scooter.
- Dashboard widget: scooter status.
- Documentation and manifest in English, French, German and Spanish; new cover image.

### Removed

- The template demo devices, weather provider and their tests.

[Unreleased]: https://github.com/gboulvin/gladys-silence-s01/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-silence-s01/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-silence-s01/releases/tag/v1.1.0
