package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
)

func sample() Review {
	return Review{ID: strings.Repeat("a", 32), Champion: "Zed", Focus: "Trading", Games: 2, Game: 1,
		Prompt: "What is the escape?", PromptVersion: 1, Choice: "Wait", Observation: "No escape", Cue: "Check the river before W",
		Evidence: &Evidence{"test.webm", 90000, 24000}}
}

func next() Review {
	r := sample()
	r.Previous = r.ID
	r.ID = strings.Repeat("b", 32)
	r.Evidence = nil
	r.Rating = "forgot"
	r.Outcome = "none"
	return r
}

func TestValidation(t *testing.T) {
	for _, change := range []func(*Review){
		func(r *Review) { r.Game = 3 },
		func(r *Review) { r.Games = 0 },
		func(r *Review) { r.Cue = " \n" },
		func(r *Review) { r.Observation = strings.Repeat("x", 601) },
		func(r *Review) { r.PromptVersion = 99 },
		func(r *Review) { r.Evidence.Name = "C:\\private\\video.mp4" },
		func(r *Review) { r.Evidence.PointMS = -1 },
		func(r *Review) { r.Evidence.PointMS = 90001 },
		func(r *Review) { r.Evidence.DurationMS = 0 },
		func(r *Review) { r.Outcome = "missed" },
		func(r *Review) { r.Previous = strings.Repeat("b", 32) },
		func(r *Review) { *r = next(); r.Rating = "remembered" },
		func(r *Review) { *r = next(); r.Outcome = "won" },
	} {
		r := sample()
		change(&r)
		if r.validate() != invalid {
			t.Errorf("accepted invalid review %+v", r)
		}
	}
	for _, outcome := range []string{"applied", "missed", "none", "unclear"} {
		r := next()
		r.Outcome = outcome
		if err := r.validate(); err != nil {
			t.Fatal(err)
		}
	}
}

func TestRestartAndConditionalWrites(t *testing.T) {
	path := filepath.Join(t.TempDir(), "journal.sqlite")
	db, err := openJournal(path)
	if err != nil {
		t.Fatal(err)
	}
	first := sample()
	if err = save(db, first); err != nil {
		t.Fatal(err)
	}
	if err = db.Close(); err != nil {
		t.Fatal(err)
	}
	db, err = openJournal(path)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	var version int
	if err = db.QueryRow("PRAGMA user_version").Scan(&version); err != nil || version != 1 {
		t.Fatal(version, err)
	}
	second := next()
	if err = save(db, second); err != nil {
		t.Fatal(err)
	}
	if err = save(db, first); err != nil {
		t.Fatal(err)
	}
	conflict := second
	conflict.Cue = "Changed"
	if save(db, conflict) != stale {
		t.Fatal("allowed overwrite")
	}
	conflict.ID = strings.Repeat("c", 32)
	if save(db, conflict) != stale || clearJournal(db, first.ID) != stale {
		t.Fatal("allowed stale operation")
	}
	rows, err := history(db)
	if err != nil || len(rows) != 2 || rows[0].ID != second.ID || rows[1].Cue != first.Cue || *rows[1].Evidence != *first.Evidence || rows[1].SavedAt == "" {
		t.Fatal(rows, err)
	}
	if err = clearJournal(db, second.ID); err != nil {
		t.Fatal(err)
	}
	rows, err = history(db)
	if err != nil || len(rows) != 0 {
		t.Fatal(rows, err)
	}
	if _, err = db.Exec("PRAGMA user_version=2"); err != nil {
		t.Fatal(err)
	}
	if migrate(db) == nil {
		t.Fatal("opened newer version")
	}
}

func TestAPI(t *testing.T) {
	db, err := openJournal(":memory:")
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	const host = "127.0.0.1:32123"
	const origin = "http://" + host
	handler := app(db, host, "test-token")
	request := func(method, host, source, token string, body []byte, want int) []byte {
		t.Helper()
		req := httptest.NewRequest(method, "http://"+host+"/sessions", bytes.NewReader(body))
		req.Header.Set("Origin", source)
		req.Header.Set("X-RankLab", token)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		if rec.Code != want {
			t.Fatalf("%s got %v want %v", method, rec.Code, want)
		}
		return rec.Body.Bytes()
	}
	payload, _ := json.Marshal(sample())
	request("GET", "wrong.host", "", "test-token", nil, 403)
	request("GET", host, "", "", nil, 403)
	request("POST", host, "", "test-token", payload, 403)
	request("POST", host, "http://other", "test-token", payload, 403)
	request("POST", host, origin, "test-token", append(payload, payload...), 400)
	request("POST", host, origin, "test-token", payload, 204)
	var entries []Entry
	if err = json.Unmarshal(request(http.MethodGet, host, "", "test-token", nil, 200), &entries); err != nil || len(entries) != 1 || entries[0].Cue != sample().Cue {
		t.Fatal(entries, err)
	}
	request("DELETE", host, origin, "", nil, 403)
	head, _ := json.Marshal(map[string]string{"Head": sample().ID})
	request("DELETE", host, origin, "test-token", head, 204)
}

func TestReviewedGame(t *testing.T) {
	db, err := openJournal(":memory:")
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	first := sample()
	raw, err := json.Marshal(first)
	if err != nil || bytes.Contains(raw, []byte("CS10")) {
		t.Fatal("legacy shape changed", err)
	}
	if err := save(db, first); err != nil {
		t.Fatal(err)
	}
	n := 0
	r := next()
	r.Opponent, r.CS10, r.Result, r.Verdict = "Ahri", &n, "win", "change"
	if err := save(db, r); err != nil {
		t.Fatal(err)
	}
	if err := save(db, r); err != nil {
		t.Fatal(err)
	}
	rows, err := history(db)
	if err != nil || len(rows) != 2 || rows[0].CS10 == nil || *rows[0].CS10 != 0 || rows[1].CS10 != nil ||
		rows[0].Opponent != "Ahri" || rows[0].Result != "win" || rows[0].Verdict != "change" {
		t.Fatal(rows, err)
	}
	for _, f := range []func(*Review){
		func(v *Review) { v.Opponent = strings.Repeat("a", 41) },
		func(v *Review) { v.Result = "won" },
		func(v *Review) { v.Verdict = "applied" },
		func(v *Review) { below := -1; v.CS10 = &below },
		func(v *Review) { above := 301; v.CS10 = &above },
	} {
		bad := r
		f(&bad)
		if bad.validate() != invalid {
			t.Errorf("accepted %+v", bad)
		}
	}
}
