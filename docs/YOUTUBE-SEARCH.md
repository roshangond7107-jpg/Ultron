# YouTube search command

The Quick Tools tab and command palette provide a YouTube search command. Enter a query and explicitly open the generated official YouTube results link in a new tab. ORACLE does not scrape YouTube pages, call the YouTube API, autoplay videos, download media or embed playback.

## Select and keep results

1. Search from Quick Tools or the command palette.
2. Choose a video on YouTube and copy its official watch, Shorts, live, embed or youtu.be URL.
3. Paste the URL into ORACLE, optionally add a title, then choose **ADD SELECTED VIDEO**.
4. The current-session list contains clickable official video links and per-item remove controls. **CLEAR SELECTED VIDEOS** clears the list.

The app validates HTTPS, exact YouTube hostnames, canonical video paths and 11-character video IDs. It accepts up to 20 unique selections. Titles and URLs are rendered as text/links, not HTML. Selections are intentionally session-only and are not persisted. This is a manual selection workflow: results are chosen on YouTube and then added by pasting a link; ORACLE does not claim to display or rank live YouTube search results.
