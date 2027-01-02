# Contributing to DragDoll

Thanks for the interest in contributing to DragDoll! Here you will find some instructions on how to create an issue or a pull request.

## Creating an issue

Please [create an issue](https://github.com/niklasramo/dragdoll/issues/new) and explain it in detail. If possible create a [reduced test case](https://css-tricks.com/reduced-test-cases/) and share a link to it.

## Creating a pull request

1. **Discuss first.**
   - The first step should always be [creating a new issue](https://github.com/niklasramo/dragdoll/issues/new) and discussing your pull request suggestion with the authors and the community.
   - After you get green light it's time to get coding.
2. **Fork the repo and create a new branch for your pull request.**
   - [Fork DragDoll](https://github.com/niklasramo/dragdoll#fork-destination-box).
   - Create a new branch for your pull request from the `main` branch. The name of the pull request branch should start with the id of the issue you opened for the pull request, e.g. `#123-fix-something`.
3. **Set up the development environment.**
   - Use Node 24.22.1 or later in the 24.x line, npm 11, Chrome and Firefox.
   - Run `npm ci` from the repository root to install all workspaces.
4. **Update the code, tests and docs.**
   - Keep changes focused on the issue.
   - Update the relevant tests and check both the [maintainer docs](docs/) and the [user guides](packages/dragdoll-docs/docs/).
5. **Build and test changes from the repository root.**
   - Run `npm run build` first. It formats the code, builds the core and both framework packages, then builds the examples.
   - Run `npm run lint` to check TypeScript, Prettier and ESLint.
   - Run `npm run test:local`, `npm run test:react:local` and `npm run test:solid:local` in Chrome and Firefox.
   - Run `npm run docs:build` to verify the VitePress site. See [Testing](docs/testing.md) for BrowserStack configuration.
6. **Create the pull request.**
   - Do your best to explain what the pull request fixes.
   - Mention which issue(s) will be closed by the pull request, e.g. `Closes #123`.
   - Request a review from [@niklasramo](https://github.com/niklasramo).
7. **You made it! Thank you so much for contributing to DragDoll!**
