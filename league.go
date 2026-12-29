package main

import (
	"context"
	"crypto/tls"
	"crypto/x509"
	_ "embed"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"sync"
	"time"
)

//go:embed riotgames.pem
var riotRoot []byte

// Only trust Riot's published CA in this client. Never inherit a proxy,
// follow a redirect or send data to a configurable host.
func leagueReader() func(context.Context) (liveSnapshot, error) {
	roots := x509.NewCertPool()
	if !roots.AppendCertsFromPEM(riotRoot) {
		panic("invalid embedded Riot root")
	}
	client := http.Client{Timeout: 1300 * time.Millisecond,
		Transport:     &http.Transport{TLSClientConfig: &tls.Config{RootCAs: roots, MinVersion: tls.VersionTLS12}, IdleConnTimeout: 10 * time.Second},
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	return func(ctx context.Context) (liveSnapshot, error) {
		var s liveSnapshot
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://127.0.0.1:2999/liveclientdata/allgamedata", nil)
		if err != nil {
			return s, err
		}
		resp, err := client.Do(req)
		if err != nil {
			return s, err
		}
		defer resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			return s, errors.New("client unavailable")
		}
		body, err := io.ReadAll(io.LimitReader(resp.Body, 2<<20))
		if err != nil {
			return s, err
		}
		err = json.Unmarshal(body, &s)
		return s, err
	}
}

type tracker struct {
	mu   sync.Mutex
	read func(context.Context) (liveSnapshot, error)
	run  *trackingRun
}
type trackingRun struct {
	id                           string
	cancel                       context.CancelFunc
	started, heartbeat, lastSeen time.Time
	state                        string
	log                          timeline
}
type trackingReply struct {
	State string
	Gaps  bool     `json:",omitempty"`
	Picks []moment `json:",omitempty"`
}

func (t *tracker) poll(ctx context.Context, run *trackingRun) {
	tick := time.NewTicker(1500 * time.Millisecond)
	defer tick.Stop()
	for {
		before := time.Now()
		s, err := t.read(ctx)
		after := time.Now()
		t.mu.Lock()
		if ctx.Err() != nil || t.run != run {
			t.mu.Unlock()
			return
		}
		if after.Sub(run.heartbeat) > 2*time.Minute || after.Sub(run.started) > 46*time.Minute {
			run.cancel()
			t.run = nil
			t.mu.Unlock()
			return
		}
		if _, ok := millis(s.GameData.GameTime); err != nil || !ok {
			run.state = "gap"
			run.log.gaps = true
			run.log.breakNext = true
			if after.Sub(run.lastSeen) > 60*time.Second {
				run.state = "ended"
			}
		} else {
			run.lastSeen = after
			run.state = "tracking"
			rtt := after.Sub(before)
			if run.log.observe(s, (before.Sub(run.started) + rtt/2).Milliseconds(), rtt.Milliseconds()) {
				run.state = "ended"
			}
		}
		ended := run.state == "ended"
		t.mu.Unlock()
		if ended {
			return
		}
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
		}
	}
}

func (t *tracker) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	var p struct{ Action, ID string }
	if r.Method != http.MethodPost || decode(w, r, &p) != nil || !idPattern.MatchString(p.ID) {
		http.Error(w, "Invalid recorder request", 400)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	reply := trackingReply{State: "waiting"}
	if p.Action == "probe" {
		s, err := t.read(r.Context())
		if _, ok := millis(s.GameData.GameTime); err == nil && ok {
			reply.State = "ready"
			for _, e := range s.Events.Events {
				if e.EventName == "GameEnd" {
					reply.State = "waiting"
					break
				}
			}
		}
	} else {
		t.mu.Lock()
		defer t.mu.Unlock()
		now := time.Now()
		run := t.run
		if p.Action == "start" {
			if run != nil && run.id != p.ID && now.Sub(run.heartbeat) < 2*time.Minute {
				http.Error(w, "Another window is tracking", 409)
				return
			}
			if run == nil || run.id != p.ID {
				if run != nil {
					run.cancel()
				}
				ctx, cancel := context.WithCancel(context.Background())
				run = &trackingRun{id: p.ID, cancel: cancel, started: now, lastSeen: now, heartbeat: now, state: "tracking"}
				t.run = run
				go t.poll(ctx, run)
			}
		}
		if run == nil || run.id != p.ID {
			http.Error(w, "Tracking expired", 409)
			return
		}
		switch p.Action {
		case "finish":
			run.cancel()
			t.run = nil
			reply = trackingReply{State: "finished", Gaps: run.log.gaps, Picks: run.log.picks()}
		case "start", "status":
			run.heartbeat = now
			reply.State = run.state
		default:
			http.Error(w, "Unknown action", 400)
			return
		}
	}
	json.NewEncoder(w).Encode(reply)
}
