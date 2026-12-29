package main

import (
	"math"
	"sort"
	"strings"
)

// A snapshot only decodes fields needed for the clock and event selection.
// Player identifiers are matched here and never enter the recording index.
type liveSnapshot struct {
	ActivePlayer struct{ RiotID, RiotIDGameName, SummonerName string }
	GameData     struct{ GameTime *float64 }
	Events       struct{ Events []liveEvent }
}
type liveEvent struct {
	EventID                           *int
	EventTime                         *float64
	EventName, KillerName, VictimName string
	Assisters                         []string
}
type anchor struct {
	GameMS, VideoMS int64
	Break           bool
}
type moment struct {
	Kind            string
	GameMS, VideoMS int64
}
type timeline struct {
	anchors   []anchor
	events    map[int]moment
	gaps      bool
	breakNext bool
}

func millis(seconds *float64) (int64, bool) {
	if seconds == nil || *seconds < 0 || *seconds > 86400 || math.IsNaN(*seconds) {
		return 0, false
	}
	return int64(math.Round(*seconds * 1000)), true
}

func (s liveSnapshot) classify(e liveEvent) string {
	switch e.EventName {
	case "ChampionKill":
		me := s.ActivePlayer
		for _, name := range append([]string{e.VictimName, e.KillerName}, e.Assisters...) {
			if name != "" && (strings.EqualFold(name, me.RiotID) || strings.EqualFold(name, me.RiotIDGameName) || strings.EqualFold(name, me.SummonerName)) {
				return "fight"
			}
		}
	case "DragonKill", "BaronKill", "HeraldKill", "TurretKilled", "InhibKilled", "HordeKill", "AtakhanKill":
		return "objective"
	}
	return ""
}

// Return true if this recording should end. Never splice a new match into it.
func (t *timeline) observe(s liveSnapshot, elapsed, roundTrip int64) bool {
	game, ok := millis(s.GameData.GameTime)
	if !ok {
		return false
	}
	if t.events == nil {
		t.events = make(map[int]moment)
	}
	if n := len(t.anchors); n > 0 && game+2000 < t.anchors[n-1].GameMS {
		t.gaps = true
		return true
	}
	if roundTrip >= 0 && roundTrip <= 750 && elapsed >= 0 {
		a := anchor{game, elapsed, t.breakNext}
		t.breakNext = false
		if n := len(t.anchors); n > 0 && !continuous(t.anchors[n-1], a) {
			t.gaps = true
		}
		t.anchors = append(t.anchors, a)
	} else {
		t.gaps = true
		t.breakNext = true
	}
	ended := false
	for _, e := range s.Events.Events {
		if e.EventName == "GameEnd" {
			ended = true
			continue
		}
		if e.EventID == nil || *e.EventID < 0 || len(t.events) >= 4096 {
			continue
		}
		if _, seen := t.events[*e.EventID]; seen {
			continue
		}
		at, valid := millis(e.EventTime)
		if !valid || at > game+1000 {
			continue
		}
		if k := s.classify(e); k != "" {
			t.events[*e.EventID] = moment{Kind: k, GameMS: at}
		}
	}
	return ended
}

func continuous(a, b anchor) bool {
	g, v := b.GameMS-a.GameMS, b.VideoMS-a.VideoMS
	return !b.Break && g > 0 && v > 0 && v <= 5000 && g-v <= 600 && v-g <= 600
}

// The event and the earlier pause point must be in one continuous segment.
// Avoid showing a moment from before a disconnect as the lead-in to a later fight.
func (t *timeline) videoAt(ms, lead int64) (int64, bool) {
	start := 0
	for i := 1; i < len(t.anchors); i++ {
		a, b := t.anchors[i-1], t.anchors[i]
		if !continuous(a, b) {
			start = i
			continue
		}
		if a.GameMS <= ms && ms <= b.GameMS {
			at := a.VideoMS + (ms-a.GameMS)*(b.VideoMS-a.VideoMS)/(b.GameMS-a.GameMS) - lead
			if at >= t.anchors[start].VideoMS {
				return at, true
			}
		}
	}
	return 0, false
}

// Sample the lane independent of the outcome, then take one of each event
// class before repeats. Each suggestion uses a disjoint 60s/30s window.
func (t *timeline) picks() []moment {
	options := []moment{{Kind: "lane", GameMS: 300000}}
	for _, v := range t.events {
		options = append(options, v)
	}
	sort.Slice(options, func(i, j int) bool {
		if options[i].GameMS != options[j].GameMS {
			return options[i].GameMS < options[j].GameMS
		}
		return options[i].Kind < options[j].Kind
	})
	chosen := []moment{}
	for _, kind := range []string{"lane", "fight", "objective", ""} {
		for _, m := range options {
			if kind != "" && m.Kind != kind {
				continue
			}
			lead := int64(8000)
			if m.Kind == "lane" {
				lead = 0
			}
			v, ok := t.videoAt(m.GameMS, lead)
			if !ok {
				continue
			}
			m.VideoMS = v
			overlaps := false
			for _, prev := range chosen {
				d := m.VideoMS - prev.VideoMS
				if d > -90000 && d < 90000 {
					overlaps = true
					break
				}
			}
			if overlaps {
				continue
			}
			chosen = append(chosen, m)
			if len(chosen) == 3 {
				return chosen
			}
			if kind != "" {
				break
			}
		}
	}
	return chosen
}
