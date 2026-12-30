# YouTube Playlist Multi-Select

Keeps YouTube's "Save to..." menu open so you can add a video to several playlists in one go, and keeps the bookmark icons accurate while you do it.

- Click a playlist to save the video, click it again to remove it, as often as you like
- The bookmark fills and empties immediately, and the list keeps its order
- Click anywhere outside the menu, or press Esc, to close it
- If YouTube rejects a change, the bookmark goes back to its real state
- Works from the Save button and from "Save to playlist" in a video's three-dot menu

## Install

1. Put this folder somewhere permanent. Chrome drops the extension if the folder moves.
2. Open `chrome://extensions` and turn on Developer mode.
3. Click **Load unpacked** and choose this folder.
4. Refresh any open YouTube tabs.

**Updating:** replace the files in the same folder, click the reload arrow on the extension's card, then refresh YouTube. Don't run two versions at once.

Needs Chrome 111 or newer.

## How it works

`content.js` runs in the page's own JavaScript world (`"world": "MAIN"`). Versions before 4.0 ran in Chrome's isolated world, so their attempts to override YouTube's close function never reached it; they un-hid a menu YouTube had already closed.

Each playlist row holds a "saved" and a "not saved" version of itself. On a click, the extension ignores YouTube's one close request and swaps the two versions, so YouTube's own code sends the right request next time. It reads YouTube's save and menu requests only to learn whether a change worked and which video the menu is for.

Right after opening, YouTube can briefly show the previous video's rows. Those are dimmed and ignore clicks until the right ones load.

## If YouTube changes something

The extension relies on these names, so check them first: `toggleable-list-item-view-model` (a row and its `data`), `tp-yt-iron-dropdown` (the menu and its `close()`), `playlistEditEndpoint`, `/browse/edit_playlist`, and `/get_panel` with `PAadd_to_playlist`. If a row isn't recognised, the extension leaves it alone and YouTube behaves as normal.

## Privacy

No permissions, no data collection, and no requests of its own.

## Changelog

### 4.0.0 (December 2026)
- Rebuilt to run inside the page instead of un-hiding a closed menu
- Bookmark icons update live, without the "Change" button workaround or reordering
- Adding and removing the same playlist works without reopening the menu
- Failed saves revert
- Protection against saving the previous video while the menu loads
- Removed the constant 100 ms scanning
