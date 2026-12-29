# Architecture

## Smallest usable system

Run a single Go process with embedded browser assets on an ephemeral IPv4 loopback port. Store completed reviews in a private SQLite file. A browser file picker supplies a temporary object URL for an existing local POV recording. The browser seeks directly into that file. The server only receives structured notes, ratings and optional media metadata. No game client, GPU inference, service account, FFmpeg or cloud storage is required for this path.

```mermaid
flowchart LR
  POV[User-selected recording] --> Play[Local playback]
  Play --> Review[Decision and reflection]
  Notes[Notes only] --> Review
  Review --> Journal[(SQLite journal)]
  Journal --> Recall[Recall before reveal]
  Recall --> Attempt[Next opportunity]
  Attempt --> Review
```

Wails and React are possible later packaging and UI choices. Validate Windows playback and user friction before adding that toolchain. Keep Go domain validation independent of the transport. Use versioned transactional SQLite migrations, conditional appends and synthetic tests.

## Shared interface and storage

The Windows and Apple silicon builds use the same embedded assets. The private browser edition uses those assets with a build-time storage flag in place of the token. The IndexedDB adapter performs an atomic head check and append in a single read-write transaction. Never switch to browser storage automatically if the desktop process is unavailable. Browser profiles and desktop databases are independent. No remote journal, automatic sync or cloud media service exists.

## Manual recording experiment

Ask the user to choose and confirm a single window using the browser display picker. Reject unverified surfaces and any audio tracks. Stop tracks when dismissed. Encode locally with MediaRecorder. Retain chunks only in the current tab and stop at roughly 45 minutes or 1 GB of encoded bytes. Browser buffering, keyframe spacing and timer throttling can cause overshoot. Stop on track end. Keep download explicit and warn about loss on tab close. This path is for testing. It has no match detection, native game-source verification, automatic file persistence, recovery or telemetry.

## Desktop automatic mode (v0.4)

One explicit confirmation arms a single shared game window. The desktop Go process probes only the documented HTTPS loopback endpoint at 127.0.0.1 port 2999. The browser never contacts Riot. The HTTP client uses the dedicated [Riot root](https://static.developer.riotgames.com/docs/lol/riotgames.pem), hostname validation, a 1.3 second timeout, a 2 MiB body limit, no proxy and no redirects. A failed probe never permits insecure fallback. The browser can continue manually. There are no League Client API, OBS, game process or Match-V5 dependencies.

While recording, the Go process samples /liveclientdata/allgamedata about every 1.5 seconds to obtain the current player, clock and event list together. A per-recording ID, one active tracker, the app's same-origin token and a two-minute heartbeat lease limit the lifetime and scope. In-memory tracking ends after a game end signal, a clock reset of over two seconds or a 60-second outage. A background tab may delay the stop signal. Only connection state is returned while tracking. Names are compared in memory and omitted from the review index. Event IDs are deduplicated per run.

Anchor game time to monotonic elapsed time at the poll midpoint. Discard slow samples over 750 ms. Reject interpolation across failed polls, pauses, gaps over five seconds and changes in clock offset over 600 ms between samples. A lead-in must remain in the same segment. The elapsed time starts when the backend receives the recording start call. This approximates video time. The initial request, encoder start, sleeping tabs and dropped frames can all cause error. Reject playback alignment when video duration and elapsed time differ by over 2.5 seconds. Agreement does not guarantee accuracy. Check independent visual anchors on real hardware.

Reserve the 5:00 game-time checkpoint when available. Prefer a player fight, then a global objective and then other supported events in time order. Stop at three nonoverlapping windows. This ordering is a testable heuristic. No event is a verdict. Original outcomes are not revealed in labels. If no usable anchors exist, preserve a manual review. Anchors expire in memory. Only the optional small markers file and the chosen journal decision persist. Name and byte length checks reduce mix-ups but cannot prove identity.

## Media lifecycle

Select a point in video time, then store a logical interval [max(0, point − 60 s), min(duration, point + 30 s)]. The default lead-up pauses before revealing the outcome. Keep only a recording label, length and offsets. Reselect the file after restarting. Metadata similarity cannot prove identity. Imported originals always belong to the user. Clearing a journal never edits them.

Check seeking with a real OBS output in Edge or Chrome. Test H.264 MP4 first, then MKV. Browser codec/container support varies. Remux compatible sources with FFmpeg when necessary. An unsupported file must leave notes usable. When managed recording arrives, render only user-pinned evidence or explicit exports, validate output before deleting any eligible managed original and show quota pressure. Prefer a bounded local full recording over an event-only rolling buffer until selection coverage is measured. At 4 Mbps a 30-minute game is about 900 MB before audio and overhead.

## Optional manual exports

The browser derives history filters and follow-ups from the local journal. It builds an editable report using selected fields only. Frame export uses a second muted video element on the existing local object URL and a bounded canvas. Only the browser receives the resulting JPEG. No upload, media server, background inference or transcoding service is involved.

Use seek targets relative to the marked video time in milliseconds. For micro, sample −3000, −1500, −500, 0, +500 and +1500. For macro, sample −45000, −20000, −5000, 0, +5000 and +15000. Skip targets outside the source duration. Browser decoding limits timestamp precision. Abort pending seeks when changing modes or closing the dialog. Sharing images is a separate user action and can expose visible chat and names.

## Future recording provider

- Arm capture with consent. Prefer a dedicated OBS game-window-only source with microphone, unrelated audio and desktop excluded. Confirm the active source and recording ownership before controls. Never stop an unrelated recording.
- Measure FPS, dropped frames, encoding time, disk usage and interrupted-recording recovery. Try hardware H.264 and 1080p60 if sustainable. No inference during gameplay.
- Collect passive local game events and clock anchors from the documented [Live Client Data API](https://developer.riotgames.com/docs/lol). Treat the game mode and ranked queue as separate facts. A missing endpoint may indicate a reconnect. Preserve partial recordings and allow manual linking.
- Use a local capture/recording ID. The review can start as soon as the file is playable. Match-V5, when authorized, reconciles in the background by region, participant, start time, duration and queue. Ask for confirmation if ambiguous. Reconciliation failures never hide a review.
- Measure pairs of game elapsed time and recording duration using local monotonic request bounds. Persist integer milliseconds and split at pauses, restarts or discontinuities. Interpolate only within a verified continuous interval. Test against visible independent anchors. Mark gaps unknown and permit manual alignment.
- Deaths, kills, objectives and bookmarks suggest candidates. Also sample a predetermined situation independently of outcome. Keep a selection reason and provenance. Merge nearby windows, surface one priority and optionally one comparison. A recall, trade, ability sequence or wave decision needs more evidence than a kill event. Separate spectator footage from original POV. [Riot replay files](https://support.riotgames.com/en-us/league-of-legends/gameplay/replays-faq-pro-tips/) are patch-dependent.
- Add durable background jobs when needed. Deduplicate using stage, source and version. Bound retries, honor rate limits, reclaim expired leases after crashes and pause heavy work during play. No mandatory wait for match sync or coaching.

## Privacy and integration

Serve only loopback requests with the expected host. Require a same-origin write and a per-process token for the journal API. Keep recordings out of HTTP bodies. Avoid logging names, content and secrets. Local files and exports are sensitive and unencrypted. Another user with OS-level access to the same profile can access them.

Review [Riot policy and registration](https://developer.riotgames.com/policies/general) in M0, including required product notices. Follow [API key rules](https://developer.riotgames.com/docs/portal) for any integration. Use fixtures before authorization. Keep credentials outside Git and desktop distributions, honor Retry-After, and handle API omissions according to the documented field contract. Use verified local HTTPS for Riot and authenticated local OBS WebSocket. No automated gameplay, game-memory access, hidden information or live advice.

[OBS controls](https://obsproject.com/kb/remote-control-guide) · [OBS protocol](https://github.com/obsproject/obs-websocket/blob/master/docs/generated/protocol.md) · [FFmpeg](https://ffmpeg.org/ffmpeg.html) · [Storage model](data-model.md)
