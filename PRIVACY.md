# Privacy policy
Effective date: 2026-11-02. Applies to Gesner v1.0.0–v1.0.1, including the internal MCI variant.

## What the extension processes
After you activate the extension and choose to detect data, it reads visible text and link/image URLs from selected page structures in the source tab. The source page title is used for export filenames. Collection and pagination happen only following your actions.

## What leaves the extension
The extension has no telemetry, analytics endpoint, account, tracking identifier, remote AI service or upload feature. It does not send collected data to the author or a server. Exporting creates a local file or writes to your clipboard at your request.

## Storage
Collected rows and settings exist in the workspace window's memory. They are not saved to browser storage or synchronized to a cloud account. Closing the workspace or clearing the session discards that in-memory data. Files and clipboard content you export remain under your control.

## Permissions
activeTab grants temporary access following toolbar activation. scripting runs the extraction function in that tab. For DocSend PDF export only, Gesner requests optional access to docsend.com and its supported image CDN. These grants persist until revoked. It reads the highlighted documents, retrieves their displayed page images from the CDN using credential-free GET requests, and writes PDFs to your chosen directory. Signed image addresses stay in memory. No document is uploaded.

## Other software and websites
A source website can still collect data and issue requests when you click pagination controls or scroll. Your browser, operating system, clipboard manager, downloaded-file synchronization and other extensions have their own behavior and policies. This extension does not control them.

Development dependency downloads and GitHub services are outside the installed extension's runtime. No external requests were observed in the synthetic extraction/export test; this is evidence for the tested flow, not a guarantee about every website.

The internal MCI variant includes an HTTPS update URL. The browser, independently of the extraction code, checks GitHub for signed extension updates. These requests may contain the extension identifier/version and ordinary connection metadata. They do not include extracted page contents, page titles, source URLs or exports. The public unpacked build has no update URL. Company Portal and device-management services have their own policies.

## Questions
Contact the maintainer through the [GitHub profile](https://github.com/Nassau-1). Do not include sensitive page contents in a public issue. See [SECURITY.md](SECURITY.md) for reporting guidance.
