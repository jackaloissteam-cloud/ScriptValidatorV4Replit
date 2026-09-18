---
name: UTF-8 validation behavior
description: Unicode validation should distinguish valid international text from actual decoding failures.
---

Valid non-ASCII characters such as German umlauts are intentional UTF-8 content and must not be reported as encoding problems. The meaningful browser-side signal is the Unicode replacement character `�`, which indicates that the original bytes could not be decoded reliably.

**Why:** The previous ASCII-only rule produced many false warnings for normal German text and could not repair the original bytes after a lossy decode.

**How to apply:** Keep international text valid by default; warn about replacement characters and tell users to re-save the source as UTF-8 when reconstruction is impossible.