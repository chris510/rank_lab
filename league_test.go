package main

import (
	"context"
	"fmt"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"
	"time"
)

// This executable is built only by go test -c. The release has no fixture
// switch and cannot be redirected to any other live game data source.
func TestPilotServer(t *testing.T) {
	if os.Getenv("RANKLAB_SYNTHETIC_SERVER") != "1" {
		t.Skip("browser integration fixture")
	}
	db, err := openJournal(":memory:")
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	listener, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	var mu sync.Mutex
	var start time.Time
	fixture := &tracker{read: func(context.Context) (liveSnapshot, error) {
		mu.Lock()
		defer mu.Unlock()
		if start.IsZero() {
			start = time.Now()
		}
		elapsed := time.Since(start)
		s := snapshot(298.6 + elapsed.Seconds())
		if elapsed > 2500*time.Millisecond {
			s.Events.Events = []liveEvent{{EventName: "GameEnd"}}
		}
		return s, nil
	}}
	host := listener.Addr().String()
	fmt.Println("http://" + host)
	t.Fatal(http.Serve(listener, appWithTracker(db, host, "test-key", fixture)))
}

func TestTrackerBoundary(t *testing.T) {
	host := "127.0.0.1:12345"
	calls := 0
	tracker := &tracker{read: func(context.Context) (liveSnapshot, error) {
		calls++
		return snapshot(1), nil
	}}
	app := appWithTracker(nil, host, "valid", tracker)
	for _, tc := range []struct {
		method, origin, key string
		want                int
	}{
		{"GET", "http://" + host, "valid", 400}, {"POST", "http://" + host, "", 403}, {"POST", "", "valid", 403},
		{"POST", "http://unknown", "valid", 403}, {"POST", "http://" + host, "valid", 200},
	} {
		req := httptest.NewRequest(tc.method, "http://"+host+"/league", strings.NewReader(`{"Action":"probe","ID":"0123456789abcdef0123456789abcdef"}`))
		req.Header.Set("Origin", tc.origin)
		req.Header.Set("X-RankLab", tc.key)
		w := httptest.NewRecorder()
		app.ServeHTTP(w, req)
		if w.Code != tc.want {
			t.Fatal(tc, w.Code)
		}
	}
	if calls != 1 {
		t.Fatalf("%d game requests", calls)
	}
}
