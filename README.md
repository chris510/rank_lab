# RankLab

A private practice journal for League of Legends. After one or two games, review one decision and save one action to try. Before you queue again, test your memory. After playing, record whether you used the cue when the situation came up.

## Run v0.4 on Windows or macOS

**Windows first run** — Follow the [Windows setup and six-minute recording check](docs/windows-pilot.txt) for the archive checksum, expected game clock, troubleshooting and optional separate test journal.

Extract the ZIP for Windows x64 or Apple silicon macOS. Open `RankLab.exe` on Windows or `RankLab.command` on Mac. These are experimental builds without publisher signatures or Apple notarization. Each includes the UI and SQLite driver. Keep the console open and use the browser tab it opens. See the [pilot guide](docs/desktop-pilot.txt) for a quick walkthrough.

### Build from source

Install [Go](https://go.dev/dl/) 1.23 or newer. Open PowerShell in the repository folder.

```powershell
go run .
```

If the browser does not open automatically, open the printed `http://127.0.0.1:...` address in Edge or Chrome. Keep the terminal and tab open during the session. Press Ctrl+C in the terminal to stop. The port can change each launch. Pass `-open=false` to skip browser launch. For a standalone local build, run `go build -o ranklab.exe .` and start `.\ranklab.exe` in PowerShell.

The first build downloads Go modules. The app then works offline. No Riot credentials, model, cloud account, external scripts or subscription are required. Coaching uses fixed questions and your own observations. An experimental recorder is available in compatible desktop browsers. The desktop build offers optional match detection and event markers. No game data connection is made by the hosted browser edition.

## Choose where to practice

The desktop builds and the private browser edition share the same UI. Each desktop app keeps its own local SQLite journal. The browser edition keeps reviews in IndexedDB in the current browser profile. These stores do not sync. Switching browser profiles or clearing site data can make a journal unavailable. The sample journal is available when your journal is empty and never writes sample reviews to storage.

## Try recording a window

Open **Record window** and choose the game window. Confirm the preview before starting. Use **Stop recording** and **Download video** before closing or refreshing the tab. Select **Review recording** to use the in-tab copy. Audio stays off. Full screens, tabs and sources without a confirmed window type are rejected. Review the visible image carefully because a window can still include private chat.

Test in a practice game first. Watch for black frames, stutters, missing duration or poor seeking. This experimental recorder buffers chunks until stopped at approximately 1 GB or 45 minutes, whichever comes first. It does not survive a crash. If unavailable, use a separate recorder or review from memory.

## Automatically follow one game on desktop

1. Run the desktop build on the same machine as League. Start a Practice Tool game. Wait for the actual game window to appear.
2. Select **Record window**, choose the game window, verify the preview and enable **Follow one League game**. Select **Arm for one game**. RankLab waits up to three minutes for a verified game connection. Use **Record manually** if detection fails. Each game needs fresh permission.
3. After recording stops, use **Download video** and **Save review markers** before closing the tab. No video is written to the journal. The optional markers file has the generated recording filename, size, elapsed time, gaps flag and up to three time targets. To reopen it, use **Open recording** and **Load markers** with the original files.
4. Choose a moment and **Watch lead-up**. A fixed five-minute lane checkpoint avoids sampling only kills and deaths. Fight and objective suggestions pause about eight seconds before their event. A global objective can be relevant even if you were far away. Skip irrelevant suggestions. Use **Adjust marker** if the timing looks off.

Automatic capture is experimental. Tracking starts after window confirmation, including when a game is already in progress. The browser buffers only that window. Check its content yourself. Stopping manually remains available. Automatic stop depends on the end event, stream ending, a substantial game clock reset, a minute without game data or a recording limit. If the Go server exits while recording, stop manually. The browser edition stays manual.

The [Riot Live Client Data API](https://developer.riotgames.com/docs/lol#game-client-api) is read on loopback only with the [published root certificate](https://static.developer.riotgames.com/docs/lol/riotgames.pem). Player names are used transiently to classify involvement. No game API key, Riot account password or installation of a system root is needed. This is a personal development build. The [registration and audit process](https://developer.riotgames.com/policies/general) has not been completed. Check it before any player-facing rollout.

## Try two sessions

1. Choose your champion, focus and game count. For a repeatable test, try Zed and Trading. Pick the first comparable trade at minutes 3–8, regardless of how it ends.
2. Open an existing POV video or skip it for a notes-only review. Try H.264 MP4 first. Seek to just before the decision, **Mark decision**, then **Watch lead-up**. Playback starts up to 60 seconds earlier and pauses at the marker.
3. Write what you would do with the information available. **Review outcome** starts up to 30 seconds of follow-up. Record one observation and a cue such as “Before I trade with W, identify my way out.” Save the session.
4. Restart the app or select **Start next session**. Write the last cue from memory before revealing it. Leave the field empty if you forgot. Grade your recall and start practice.
5. After playing, log applied, missed, no opportunity or unclear for the previous cue. Review one new decision and save. In **Journal**, expand the first session to see how its cue went. Only applied and missed count toward comparable attempts.

Completed reviews persist in `%APPDATA%\RankLab\ranklab.sqlite` on Windows or `~/Library/Application Support/RankLab/ranklab.sqlite` on Mac. Use `-data` with a private directory to override it. Unsaved work, including the recall check, lasts only in the current tab until you save the full review. The journal and JSON exports are unencrypted. Keep them out of Git.

Videos stay in your chosen location. RankLab stores the filename, duration and marker. Reopen the original file from its journal entry for playback. Check the content yourself because a name and length match cannot prove identity. **Erase journal** clears saved reviews and the current draft after confirmation. It leaves videos and downloaded exports alone.

## Review several weeks of games

- Add the lane opponent to revisit your last three observations and cues for that matchup. The field takes a champion name, never a player ID. When scoring the selected game you can record result, CS at ten and whether you would repeat your decision. Leave unknown values blank.
- Choose **Use last cue** after revealing the outcome to keep practicing the same habit with the same champion and focus. In **Journal**, the timeline groups repeated wording. A new cue starts a separate history. Use **No opportunity** when there was no comparable situation and **Unclear** when you cannot judge.
- Filter by champion, opponent, focus and local save date. Last 7 or 28 days includes today and shows the previous equal period. Only the selected game is reviewed, even in a two-game session. Results are self-reported. The follow-ups belong to cues written in the selected reviews and can happen later in different matchups. See [count definitions](docs/data-model.md#pilot-analysis).
- Select **Prepare review report** to inspect and edit a text summary of the filtered reviews. Download the copy you want to keep. It excludes raw recall answers, video, filenames and internal identifiers. It includes your free text. Check for private details before manually sharing.
- Select **Preview frames** after outcome reveal or from a reopened journal video. Compare micro or macro timing and save the JPEG if useful. Images can show chat and player names. Nothing is sent automatically. Sampled frames cannot establish exact input order or what you noticed.

## Verification

```powershell
go test ./...
go vet ./...
```

With a recent Node.js installation, run `node --test tests/progress.test.mjs tests/moments.test.mjs` for filtered history, local calendar windows, cue attribution, report content and frame selection. To build a ZIP including notices and the pilot guide, run `python scripts/package_windows.py`. Add `--target macos-arm64` for Apple silicon. The output is in `dist/`. To create static assets for the separate browser edition, run `python scripts/browser_preview.py dist/web` and serve that directory on localhost or HTTPS.

For the optional automated browser test, install Python, Playwright for Python, Chromium (`python -m playwright install chromium`) and FFmpeg with libvpx. Run `python tests/smoke.py` from this folder. The test generates a synthetic video, builds a temporary executable, verifies playback, restarts the app, checks recall and notes, exports the journal and erases its temporary data. Set `CHROMIUM_PATH` to use an existing Chromium executable.

Run `python tests/recording.py` with the same dependencies to exercise window rejection, real MediaRecorder encoding of synthetic canvas frames, download and reopening the recording. This test does not open a screen picker or access a real desktop.

Run `python tests/automatic.py` with the same dependencies. It starts a separate Go test binary with a simulated game clock and the normal tracker. Chromium records a synthetic stream, waits for automatic stop, downloads a marker file and video, then reopens and saves a decision. The production binary has no simulated data source.

Use a disposable directory with `go run . -data .\data\smoke` for the walkthrough above. Export JSON, confirm two linked entries and erase only the test journal. Test a missing or unsupported recording and check that notes still work. Windows playback with a real recording and the [five-session pilot](docs/product-vision.md#pilot) remain open.

## Project decisions

- [Product vision and pilot](docs/product-vision.md)
- [Architecture](docs/architecture.md)
- [Data model](docs/data-model.md)
- [Coaching and AI decision](docs/ai-analysis.md)
- [Competitor research](docs/competitor-research.md)
- [Milestones](docs/roadmap.md)
- [Contributor instructions](AGENTS.md)

[Learning loop #1](https://github.com/chris510/rank_lab/issues/1) · [Windows feasibility #2](https://github.com/chris510/rank_lab/issues/2)

RankLab is an independent project. It has no affiliation with or endorsement from Riot Games.
