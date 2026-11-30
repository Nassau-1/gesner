# DocSend PDF export
Accepted 2026-11-30.

Capture the highlighted tabs in the originating window before opening the workspace. Request optional reader and image-CDN access when the user enables PDF export. The activeTab grant alone applies only to the active tab.

Bind extraction to the selected document URL and browser document ID. Read numbered page images from the signed-in reader, scrolling when required. Only the observed HTTPS CDN image route is accepted. Fetch the displayed image with credentials omitted and redirects disabled. Preserve pixel dimensions, page order and watermarks in a local PDF. Viewport screenshots lost fine print when zoomed out. An LLM is unnecessary.

The directory handle and signed URLs are session-only. Complete a document before creating its output. Use unique filenames on collisions and report per-document failures. Future viewer layouts and other image hosts require explicit adapter review.
