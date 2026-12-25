---
"@flint.fyi/typescript-language": minor
---

The native addon that runs tsrs now comes prebuilt in an `@flint.fyi/tsrs-binding-<platform>` package for macOS (arm64 and x64), Linux (arm64 and x64, with glibc 2.35 or later or musl) and Windows (x64), which installs as an optional dependency on the matching platform.
On other platforms, including Windows on Arm, linting TypeScript files fails with an error that lists the supported ones.
