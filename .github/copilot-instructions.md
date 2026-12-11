# Pinpoint

Pinpoint's Firefox extension, local Queue and agent skill must work on macOS and
Windows. Check platform-specific keyboard labels, path quoting, shell commands
and process handling whenever changing those flows. Selection is Option + Shift + P
on Mac / Alt + Shift + P on Windows; pasting is ⌘ + V / Ctrl + V; `/pinpoint`
is the same everywhere. Never claim Windows execution was tested on a Mac.

Treat GitHub as the source of truth for updates, not another local checkout or a
cache. Preserve the user's Queue, History, receipts and website edits. Installing
the add-on does not update the separately running Queue. A signed XPI in Releases
is required for persistent Firefox installation; do not call an unsigned ZIP an XPI.
