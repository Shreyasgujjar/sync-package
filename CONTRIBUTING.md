# Contributing to ccusage-monitor

First off, thank you for considering contributing to ccusage-monitor! It's people like you that make ccusage-monitor such a great tool.

## Code of Conduct

This project and everyone participating in it is governed by our Code of Conduct. By participating, you are expected to uphold this code. Please report unacceptable behavior to support@ccusage-monitor.com.

## How Can I Contribute?

### Reporting Bugs

Before creating bug reports, please check existing issues as you might find out that you don't need to create one. When you are creating a bug report, please include as many details as possible:

* **Use a clear and descriptive title** for the issue to identify the problem.
* **Describe the exact steps which reproduce the problem** in as many details as possible.
* **Provide specific examples to demonstrate the steps**.
* **Describe the behavior you observed after following the steps** and point out what exactly is the problem with that behavior.
* **Explain which behavior you expected to see instead and why.**
* **Include screenshots and animated GIFs** which show you following the described steps and clearly demonstrate the problem.
* **Include your environment details:**
  * OS and version
  * Node.js version
  * npm version
  * ccusage-monitor version
  * Claude Code version

### Suggesting Enhancements

Enhancement suggestions are tracked as GitHub issues. When creating an enhancement suggestion, please include:

* **Use a clear and descriptive title** for the issue to identify the suggestion.
* **Provide a step-by-step description of the suggested enhancement** in as many details as possible.
* **Provide specific examples to demonstrate the steps**.
* **Describe the current behavior** and **explain which behavior you expected to see instead** and why.
* **Explain why this enhancement would be useful** to most ccusage-monitor users.

### Pull Requests

1. Fork the repo and create your branch from `main`.
2. If you've added code that should be tested, add tests.
3. If you've changed APIs, update the documentation.
4. Ensure the test suite passes.
5. Make sure your code lints.
6. Issue that pull request!

## Development Setup

1. **Fork and clone the repository:**
   ```bash
   git clone https://github.com/your-username/ccusage-monitor.git
   cd ccusage-monitor
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Create a branch:**
   ```bash
   git checkout -b feature/your-feature-name
   ```

4. **Make your changes and test locally:**
   ```bash
   # Link the package locally
   npm link
   
   # Test your changes
   ccusage-monitor --version
   ```

5. **Run tests:**
   ```bash
   npm test
   ```

6. **Lint your code:**
   ```bash
   npm run lint
   ```

## Development Guidelines

### Code Style

* Use 2 spaces for indentation
* Use semicolons
* Use `const` and `let`, avoid `var`
* Use async/await over promises when possible
* Add JSDoc comments for all functions
* Follow existing code style

Example:
```javascript
/**
 * Syncs data to the API
 * @param {Object} data - The data to sync
 * @returns {Promise<Object>} The sync result
 */
async function syncData(data) {
  const result = await api.sync(data);
  return result;
}
```

### Commit Messages

* Use the present tense ("Add feature" not "Added feature")
* Use the imperative mood ("Move cursor to..." not "Moves cursor to...")
* Limit the first line to 72 characters or less
* Reference issues and pull requests liberally after the first line

Example:
```
Add support for Windows background sync

- Implement Windows service wrapper
- Add Task Scheduler integration
- Update documentation for Windows users

Fixes #123
```

### Testing

* Write tests for new features
* Update tests when changing existing features
* Ensure all tests pass before submitting PR
* Aim for >80% code coverage

Test structure:
```javascript
describe('Feature Name', () => {
  it('should do something specific', async () => {
    // Arrange
    const input = 'test';
    
    // Act
    const result = await feature(input);
    
    // Assert
    expect(result).toBe('expected');
  });
});
```

### Documentation

* Update README.md for user-facing changes
* Update inline code comments
* Add JSDoc for new functions
* Update CHANGELOG.md following Keep a Changelog format

## Project Structure

```
ccusage-monitor/
├── bin/
│   └── cli.js           # CLI entry point
├── lib/
│   ├── sync.js          # Core sync logic
│   ├── parser.js        # JSONL parser
│   ├── api.js           # API client
│   ├── config.js        # Configuration manager
│   └── utils.js         # Utility functions
├── scripts/
│   ├── postinstall.js   # Post-install script
│   └── install-service.sh # Service installation
├── test/
│   ├── sync.test.js     # Sync tests
│   ├── parser.test.js   # Parser tests
│   └── fixtures/        # Test data
├── index.js             # Main module export
├── package.json         # Package configuration
├── README.md            # User documentation
├── CHANGELOG.md         # Version history
├── CONTRIBUTING.md      # This file
└── LICENSE              # MIT License
```

## Release Process

1. Update version in package.json
2. Update CHANGELOG.md
3. Commit changes: `git commit -m "Release v1.x.x"`
4. Tag release: `git tag v1.x.x`
5. Push: `git push origin main --tags`
6. Publish to npm: `npm publish`

## Questions?

Feel free to open an issue with the "question" label or reach out to:
- Email: support@ccusage-monitor.com
- Discord: https://discord.gg/ccusage

## Recognition

Contributors will be added to the package.json contributors list and mentioned in release notes.

Thank you for contributing! 🎉