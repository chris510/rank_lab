package main

import (
	"context"
	"encoding/json"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
	"time"
)

func snapshot(second float64) liveSnapshot {
	s := liveSnapshot{}
	s.GameData.GameTime = &second
	s.ActivePlayer.RiotID = "Player#123"
	return s
}

func TestReviewSelection(t *testing.T) {
	// Video starts 30s after game start. The checkpoint is independent of results.
	var line timeline
	for elapsed := int64(0); elapsed <= 620000; elapsed += 1500 {
		line.observe(snapshot(30+float64(elapsed)/1000), elapsed, 40)
	}
	var s liveSnapshot
	if err := json.Unmarshal([]byte(`{"activePlayer":{"riotId":"Player#123"},"gameData":{"gameTime":651},
 "events":{"Events":[
 {"EventID":0,"EventName":"GameStart","EventTime":0},
 {"EventID":1,"EventName":"ChampionKill","VictimName":"Else","EventTime":50},
 {"EventID":2,"EventName":"ChampionKill","KillerName":"Player#123","EventTime":320},
 {"EventID":3,"EventName":"ChampionKill","Assisters":["Player#123"],"EventTime":431.5},
 {"EventID":3,"EventName":"ChampionKill","VictimName":"Player#123","EventTime":500},
 {"EventID":4,"EventName":"DragonKill","EventTime":455},
 {"EventID":5,"EventName":"BaronKill","EventTime":600},
 {"EventID":6,"EventName":"GameEnd","EventTime":650}
 ]}}`), &s); err != nil {
		t.Fatal(err)
	}
	if !line.observe(s, 621000, 25) {
		t.Fatal("game end not detected")
	}
	want := []moment{{"lane", 300000, 270000}, {"fight", 431500, 393500}, {"objective", 600000, 562000}}
	if got := line.picks(); !reflect.DeepEqual(got, want) || len(line.events) != 4 {
		t.Fatal(got, line.events)
	}
	if !line.observe(snapshot(0), 623000, 20) {
		t.Fatal("merged another game's clock")
	}
}

func TestNoGuessingAcrossGaps(t *testing.T) {
	for _, test := range []struct {
		elapsed, latency int64
		game             float64
	}{
		{8000, 10, 307}, {2000, 10, 299}, {2000, 800, 301}, {2000, 10, 310},
	} {
		var line timeline
		line.observe(snapshot(299), 0, 12)
		line.observe(snapshot(test.game), test.elapsed, test.latency)
		if len(line.picks()) != 0 || !line.gaps {
			t.Fatal(test)
		}
	}
	var line timeline
	line.observe(snapshot(299), 0, 12)
	line.breakNext = true
	line.observe(snapshot(302), 3000, 12)
	for i := int64(4); i <= 14; i++ {
		line.observe(snapshot(float64(299+i)), i*1000, 15)
	}
	if len(line.picks()) > 0 {
		t.Fatal("explicit gap crossed")
	}
	if _, ok := line.videoAt(306000, 8000); ok {
		t.Fatal("unsafe lead-in")
	}
	if v, ok := line.videoAt(312000, 8000); !ok || v != 5000 {
		t.Fatal(v, ok)
	}
	if _, ok := line.videoAt(370000, 0); ok {
		t.Fatal("extrapolation")
	}
}

func TestTrackerPrivacy(t *testing.T) {
	id := strings.Repeat("a", 32)
	read := func(ctx context.Context) (liveSnapshot, error) { return snapshot(100), nil }
	tracker := &tracker{read: read}
	call := func(action, target string, code int) string {
		t.Helper()
		w := httptest.NewRecorder()
		r := httptest.NewRequest("POST", "/league", strings.NewReader(`{"Action":"`+action+`","ID":"`+target+`"}`))
		tracker.ServeHTTP(w, r)
		if w.Code != code {
			t.Fatalf("%s %d %s", action, w.Code, w.Body.String())
		}
		return w.Body.String()
	}
	if !strings.Contains(call("probe", id, 200), "ready") {
		t.Fatal("not ready")
	}
	call("start", id, 200)
	other := strings.Repeat("b", 32)
	call("start", other, 409)
	call("finish", other, 409)
	tracker.mu.Lock()
	tracker.run.log.anchors = []anchor{{299000, 1000, false}, {301000, 3000, false}}
	tracker.run.cancel()
	tracker.mu.Unlock()
	if got := call("status", id, 200); strings.Contains(got, "Picks") || strings.Contains(got, "Player") {
		t.Fatal(got)
	}
	if got := call("finish", id, 200); !strings.Contains(got, "lane") || strings.Contains(got, "Player") {
		t.Fatal(got)
	}
	call("status", id, 409)
	// Two-minute lease can't leave a polling loop running after tab loss.
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	tracker.run = &trackingRun{started: time.Now(), heartbeat: time.Now().Add(-3 * time.Minute), cancel: cancel}
	tracker.poll(ctx, tracker.run)
	if tracker.run != nil || ctx.Err() == nil {
		t.Fatal("lease did not expire")
	}
}
