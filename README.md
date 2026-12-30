# YOUTUBE PLAYLIST FIX

Chrome extension and Firefox userscript that keep YouTube's "Save to..." window open, so you can save a video to several playlists without reopening it each time.

**[Download the latest version](https://github.com/De-Pattern/Youtube-Multi-Select-Playlist-Fix/releases/latest)**

## What it does

- Save to or remove from as many playlists as you want while the window stays open
- Add and remove the same playlist repeatedly, no reopening needed
- Bookmark icons fill and empty as you click, and the list doesn't reorder
- Close the window by clicking off it or pressing ESC
- Works from the Save button and from "Save to playlist" in a video's 3-dot menu

## Install (Chrome 111 or newer)

1. Download `youtube-playlist-multiselect-4.0.0.zip` from the [latest release](https://github.com/De-Pattern/Youtube-Multi-Select-Playlist-Fix/releases/latest) (not "Source code").
2. Extract it to a permanent location, for example `C:\ChromeExtensions\`. Chrome drops the extension if the folder is moved or deleted.
3. Go to `chrome://extensions/` and turn on **Developer mode** (top right).
4. If you have an older version installed, remove it. Two versions shouldn't run together.
5. Click **Load unpacked** and select the `youtube-playlist-multiselect` folder (the one containing `manifest.json`).
6. Refresh any open YouTube tabs.

## Install (Firefox)

1. Install [Tampermonkey](https://addons.mozilla.org/firefox/addon/tampermonkey/).
2. Create a new script, replace its contents with `youtube-playlist-multiselect.user.js` from the latest release, and save.
3. Refresh YouTube.

The 4.0.0 userscript uses the same code as the extension but hasn't been tested in Firefox yet. Please open an issue if something is off.

## Known limitations

- If you click quickly, YouTube shows its "Saved to..." messages one at a time, so they can lag behind. The bookmark icons are current.
- A YouTube update can break this. If the window starts closing again, check for a new release or open an issue.

## Privacy

No permissions, no data collection, and no requests of its own. It only runs on youtube.com.

The source is in [`youtube-playlist-multiselect/`](youtube-playlist-multiselect), with notes on how it works. Older versions are on the [Releases](https://github.com/De-Pattern/Youtube-Multi-Select-Playlist-Fix/releases) page.
