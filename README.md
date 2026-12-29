# RankLab

A private practice journal for League of Legends. After one or two games, review one decision and save one action to try. Before you queue again, test your memory. After playing, record whether you used the cue when the situation came up.

## Run v0.1 on Windows

Install [Go](https://go.dev/dl/) 1.23 or newer. Open PowerShell in the repository folder.

```powershell
go run .
```

Open the printed `http://127.0.0.1:...` address in Edge or Chrome. Keep the terminal and tab open during the session. Press Ctrl+C in the terminal to stop. The port can change each launch. For a standalone local build, run `go build -o ranklab.exe .` and start `.\ranklab.exe` in PowerShell.

The first build downloads Go modules. The app then works offline. No Riot credentials, model, cloud account, external scripts or subscription are required. Coaching uses fixed questions and your own observations. Recording and automatic event detection are future work.

## Try two sessions

1. Choose your champion, focus and game count. For a repeatable test, try Zed and Trading. Pick the first comparable trade at minutes 3–8, regardless of how it ends.
2. Open an existing POV video or skip it for a notes-only review. Try H.264 MP4 first. Seek to just before the decision, **Mark decision**, then **Watch lead-up**. Playback starts up to 60 seconds earlier and pauses at the marker.
3. Write what you would do with the information available. **Review outcome** starts up to 30 seconds of follow-up. Record one observation and a cue such as “Before I trade with W, identify my way out.” Save the session.
4. Restart the app or select **Start next session**. Write the last cue from memory before revealing it. Leave the field empty if you forgot. Grade your recall and start practice.
5. After playing, log applied, missed, no opportunity or unclear for the previous cue. Review one new decision and save. In **Journal**, expand the first session to see how its cue went. Only applied and missed count toward comparable attempts.

Completed reviews persist in `%APPDATA%\RankLab\ranklab.sqlite` on Windows. Use `-data` with a private directory to override it. Unsaved work, including the recall check, lasts only in the current tab until you save the full review. The journal and JSON exports are unencrypted. Keep them out of Git.

Videos stay in your chosen location. RankLab stores the filename, duration and marker. Reopen the original file from its journal entry for playback. Check the content yourself because a name and length match cannot prove identity. **Erase journal** clears saved reviews and the current draft after confirmation. It leaves videos and downloaded exports alone.

## Verification

```powershell
go test ./...
go vet ./...
```

For the optional automated browser test, install Python, Playwright for Python, Chromium (`python -m playwright install chromium`) and FFmpeg with libvpx. Run `python tests/smoke.py` from this folder. The test generates a synthetic video, builds a temporary executable, verifies playback, restarts the app, checks recall and notes, exports the journal and erases its temporary data. Set `CHROMIUM_PATH` to use an existing Chromium executable.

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
