Read `CONTRIBUTING.md` first. It has the rules for what fits, the commands and the structure.

- Never put a real person or a real GEDCOM file in this repository. Use the invented Linden family or make up a small file.
- No requests to other origins, ever. `e2e/privacy.spec.ts` guards this.
- The project uses pnpm and Vite+. `vp check` formats, lints and checks types, and `vp test` runs the unit tests.
- `pnpm e2e` tests the last build, so run `pnpm build` first.
