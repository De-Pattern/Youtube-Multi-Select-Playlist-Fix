// ==UserScript==
// @name         YouTube Playlist Multi-Select
// @version      4.0.0
// @description  Keeps YouTube's "Save to playlist" menu open so you can pick several playlists, with live bookmark icons.
// @match        *://*.youtube.com/*
// @run-at       document-start
// @grant        none
// @noframes
// ==/UserScript==

// YouTube Playlist Multi-Select 4.0
//
// Runs in the page's own JavaScript world ("world": "MAIN" in manifest.json),
// because everything below touches objects that belong to YouTube's code and
// are invisible to a normal, isolated content script.
//
// Each row of the "Save to..." menu holds two versions of itself, "not saved"
// and "saved", each with its own label, icon and add/remove command. YouTube
// draws one of them, sends its command on click, and closes the menu. We:
//   1. ignore that one close request, so the menu never closes in the first place
//   2. swap the two versions, so the next click does the opposite
//   3. redraw the bookmark, and undo both if YouTube reports a failure
// Clicking away, Esc and page navigation are left entirely to YouTube.

(() => {
  'use strict';

  if (window.__ytPlaylistMultiSelect) return;
  window.__ytPlaylistMultiSelect = '4.0.0';

  const ROW = 'toggleable-list-item-view-model';
  const MENU = 'tp-yt-iron-dropdown';
  const CLOSE_GUARD_MS = 400;
  const LOADING_MS = 10000; // longest we wait for the right video's rows

  // YouTube's own bookmark shape. The outline icon is this plus an inner cut-out.
  const FILLED = 'M19 2H5a2 2 0 00-2 2v16.887c0 1.266 1.382 2.048 2.469 1.399L12 18.366l6.531 3.919c1.087.652 2.469-.131 2.469-1.397V4a2 2 0 00-2-2Z';
  const OUTLINE = FILLED + 'M5 20.233V4h14v16.233l-6.485-3.89-.515-.309-.515.309L5 20.233Z';

  // The newest "Save to..." menu YouTube asked its server for.
  const panel = { video: null, at: 0 };
  // "video|playlist" -> most recent click there: { row, data, saved, at }
  const lastClick = new Map();

  // ── Reading a row ─────────────────────────────────────────────

  function editOf(model) {
    const tap = model?.rendererContext?.commandContext?.onTap;
    const commands = tap?.parallelCommand?.commands || tap?.serialCommand?.commands || [tap];
    for (const c of commands) {
      const edit = c?.innertubeCommand?.playlistEditEndpoint;
      if (edit) return edit;
    }
    return null;
  }

  // Returns null for anything that is not a playlist row we fully understand,
  // in which case YouTube's normal behaviour is left alone.
  function read(data) {
    const off = data?.defaultListItem?.listItemViewModel;
    const on = data?.toggledListItem?.listItemViewModel;
    const id = editOf(off)?.playlistId;
    if (!id || !editOf(on)) return null;
    const video = [off, on].flatMap((m) => editOf(m).actions || []).find((a) => a.addedVideoId)?.addedVideoId;
    return { id, video, key: video + '|' + id, shown: data.initialState?.isToggled ? on : off, other: data.initialState?.isToggled ? off : on };
  }

  const isAdd = (model) => !!editOf(model)?.actions?.some((a) => a.action === 'ACTION_ADD_VIDEO');

  const disagrees = (r, click) => click.saved === isAdd(r.shown);

  // ── Flipping a row ────────────────────────────────────────────

  function swapKeys(a, b, keys) {
    for (const k of keys) [a[k], b[k]] = [b[k], a[k]];
  }

  // Calling this twice puts the data back exactly as it was.
  function flip(data) {
    const r = read(data);
    if (!r) return;
    // In place: YouTube's click handler keeps a reference to these objects.
    swapKeys(r.shown.rendererContext, r.other.rendererContext, ['commandContext', 'accessibilityContext']);
    swapKeys(r.shown, r.other, ['trailingImage']);
  }

  // Draws the row from its data, whatever is on screen now.
  function paint(row) {
    const r = read(row.data);
    if (!r) return;
    const saved = !isAdd(r.shown);
    const button = row.querySelector('button');
    const label = r.shown.rendererContext.accessibilityContext?.label;
    button?.setAttribute('aria-pressed', String(saved));
    if (label) button?.setAttribute('aria-label', label);
    const paths = row.querySelectorAll('[class*="Trailing"] svg path');
    if (paths.length === 1) paths[0].setAttribute('d', saved ? FILLED : OUTLINE);
  }

  // YouTube reuses row elements for other videos, and can swap in fresh data
  // while the menu is open. It only redraws what it thinks has changed, so a
  // row we have painted must be repainted whenever it is given new data.
  const tracked = new WeakSet();
  function track(row) {
    if (tracked.has(row)) return;
    tracked.add(row);
    let data = row.data;
    Object.defineProperty(row, 'data', {
      configurable: true,
      enumerable: true,
      get: () => data,
      set(next) {
        data = next;
        // Loaded before our last click was saved? Then the click wins.
        const r = read(next);
        const click = r && lastClick.get(r.key);
        if (click?.at > panel.at && disagrees(r, click)) flip(next);
        setTimeout(() => paint(row), 0);
      },
    });
  }

  function flipAndPaint({ row, data }) {
    flip(data);
    if (row.data === data) paint(row);
  }

  // ── Keeping the menu open ─────────────────────────────────────

  const guards = new WeakMap();

  // YouTube calls menu.close() while handling the row click. Clicking away and
  // Esc go through menu.cancel(), so they are unaffected by this.
  function ignoreClose(menu) {
    clearTimeout(guards.get(menu));
    menu.close = () => {};
    guards.set(menu, setTimeout(() => { delete menu.close; }, CLOSE_GUARD_MS));
  }


  window.addEventListener('click', (e) => {
    const row = e.target?.closest?.(ROW);
    const menu = row?.closest(MENU);
    const data = row?.data;
    const r = menu && read(data);
    if (!r) return;
    if (isStale(r)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    menu.querySelectorAll(ROW).forEach(track);
    ignoreClose(menu);
    const click = { row, data, saved: isAdd(r.shown), at: performance.now() };
    lastClick.set(r.key, click);
    // After YouTube's own handler has picked up the current command.
    setTimeout(() => flipAndPaint(click), 0);
  }, true);

  // ── Waiting for the right video ───────────────────────────────

  // For a moment after opening, YouTube still shows the previous video's rows.
  // Clicking one would save the wrong video, so they are dimmed and inert.
  function isStale(r) {
    return !!panel.video && r.video !== panel.video && performance.now() - panel.at < LOADING_MS;
  }

  function dimWhileStale() {
    let list = null;
    const tick = () => {
      const row = [...document.querySelectorAll(MENU + ' ' + ROW)].find((el) => el.getClientRects().length);
      const r = row && read(row.data);
      const stale = r && isStale(r);
      if (stale) {
        list = row.parentElement;
        list.style.opacity = '0.4';
      }
      const waiting = stale || (!r && performance.now() - panel.at < LOADING_MS);
      if (waiting) requestAnimationFrame(tick);
      else if (list) list.style.opacity = '';
    };
    tick();
  }

  // ── Watching YouTube's requests ───────────────────────────────────────

  async function jsonBody(input, init) {
    let bytes = input instanceof Request
      ? await input.clone().arrayBuffer()
      : await new Response(init?.body).arrayBuffer();
    const head = new Uint8Array(bytes, 0, Math.min(2, bytes.byteLength));
    if (head[0] === 0x1f && head[1] === 0x8b) {
      const plain = new Response(bytes).body.pipeThrough(new DecompressionStream('gzip'));
      bytes = await new Response(plain).arrayBuffer();
    }
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  const queues = new Map(); // "video|playlist" -> promise of the edit in progress
  const realFetch = window.fetch;

  async function sendEdit(self, args) {
    const body = await jsonBody(...args).catch(() => null);
    const edit = body?.actions?.[0];
    const id = (edit?.addedVideoId || edit?.removedVideoId) + '|' + body?.playlistId;
    const send = () => realFetch.apply(self, args);
    if (!lastClick.has(id)) return send();

    // Quick add/remove clicks on one playlist go out in the order they were made.
    const click = lastClick.get(id);
    const result = (queues.get(id) || Promise.resolve()).then(send);
    const settled = result.then(async (res) => {
      const reply = await res.clone().json().catch(() => null);
      return res.ok && (!reply?.status || reply.status === 'STATUS_SUCCEEDED');
    }).catch(() => false).then((ok) => {
      // A newer click on this playlist decides the outcome instead.
      const last = queues.get(id) === settled;
      if (last) queues.delete(id);
      if (ok || !last) return;
      click.saved = !click.saved;
      // The row may have been given newer data for this same video since.
      const data = read(click.row.data)?.key === id ? click.row.data : click.data;
      if (disagrees(read(data), click)) flipAndPaint({ row: click.row, data });
    });
    queues.set(id, settled);
    return result;
  }

  async function notePanel(at, body) {
    const { panelId, params } = await body;
    if (panelId !== 'PAadd_to_playlist') return;
    // params is a small base64 message; the video ID is an 11-character field.
    const text = atob(decodeURIComponent(params).replace(/-/g, '+').replace(/_/g, '/'));
    panel.at = at;
    panel.video = text.match(/\x0b([\w-]{11})/)?.[1] || null;
    dimWhileStale();
  }

  window.fetch = function (...args) {
    const url = typeof args[0] === 'string' ? args[0] : args[0]?.url || String(args[0]);
    if (url.includes('/browse/edit_playlist')) return sendEdit(this, args);
    if (url.includes('/get_panel')) notePanel(performance.now(), jsonBody(...args)).catch(() => {});
    return realFetch.apply(this, args);
  };
})();
