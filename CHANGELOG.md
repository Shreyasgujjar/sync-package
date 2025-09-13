# Changelog

All notable changes to the ccusage-monitor package will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.3.0] - 2024-01-12

### Added
- Comprehensive documentation with examples
- MIT License
- Windows support for background sync
- System service installation scripts
- Proxy configuration support
- Debug mode for troubleshooting
- Log rotation at 10MB
- Environment variable configuration

### Changed
- Improved error handling and retry logic
- Better duplicate detection algorithm
- Enhanced performance for large JSONL files
- Updated npm package metadata

### Fixed
- Memory leak in file watching
- Background process not stopping properly
- API connection timeout issues

## [1.2.0] - 2024-01-05

### Added
- Smart duplicate detection using SHA-256 hashing
- Incremental sync tracking
- Session-level deduplication
- Message-level deduplication

### Changed
- Optimized memory usage for large files
- Improved sync performance by 40%

### Fixed
- Duplicate data uploads
- Session ordering issues

## [1.1.0] - 2024-01-01

### Added
- Background daemon mode (default)
- Automatic process management
- PID file tracking
- Status command for checking sync state
- Log following with --follow flag

### Changed
- Default mode is now background instead of foreground
- Improved logging with timestamps
- Better error messages

### Fixed
- Process not detaching properly on Linux
- Log file permissions issues

## [1.0.0] - 2023-12-25

### Added
- Initial release
- Core sync functionality
- CLI commands (init, start, stop, status, sync, logs, config)
- Automatic Claude data directory detection
- API key authentication
- Configurable sync intervals
- Cross-platform support (macOS, Linux)
- Real-time sync statistics
- Offline queue support
- Configuration management
- Logging system

### Features
- Parse Claude JSONL files
- Calculate token usage and costs
- Batch upload to CCUsage Monitor API
- Progress tracking
- Error handling and retry logic

## [0.9.0-beta] - 2023-12-15

### Added
- Beta release for testing
- Basic sync functionality
- Manual sync mode only

### Known Issues
- No background mode
- Limited error handling
- No duplicate detection

---

## Upcoming Features (Roadmap)

### [1.4.0] - Planned
- [ ] Webhook notifications for sync events
- [ ] Metrics export (JSON, CSV)
- [ ] Multi-account support
- [ ] Data compression for uploads
- [ ] Automatic updates

### [1.5.0] - Planned
- [ ] GUI configuration tool
- [ ] Browser extension integration
- [ ] Mobile app notifications
- [ ] Team collaboration features
- [ ] Advanced filtering options

### [2.0.0] - Planned
- [ ] Complete rewrite in TypeScript
- [ ] Plugin architecture
- [ ] Custom data processors
- [ ] API v2 with GraphQL support
- [ ] Real-time streaming sync

## Support

For issues, feature requests, or questions:
- GitHub Issues: https://github.com/ccusage/ccusage-monitor/issues
- Email: support@ccusage-monitor.com
- Discord: https://discord.gg/ccusage