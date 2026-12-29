package main

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	_ "modernc.org/sqlite"
)

type Evidence struct {
	Name       string
	DurationMS int64
	PointMS    int64
}

type Review struct {
	ID, Previous             string
	Champion, Focus          string
	Games, Game              int
	Prompt                   string
	PromptVersion            int
	Choice, Observation, Cue string
	Recall, Rating, Outcome  string
	Evidence                 *Evidence

	// Keep absent fields out of v0.1 payloads so exact retries stay idempotent.
	Opponent string `json:",omitempty"`
	Result   string `json:",omitempty"`
	CS10     *int   `json:",omitempty"`
	Verdict  string `json:",omitempty"`
}

type Entry struct {
	Review
	SavedAt string
}

var (
	invalid   = errors.New("invalid or incomplete session")
	stale     = errors.New("journal changed, reload before saving")
	idPattern = regexp.MustCompile("^[a-f0-9]{32}$")
)

func validText(s string, limit int) bool {
	return strings.TrimSpace(s) != "" && utf8.RuneCountInString(s) <= limit
}

func (r Review) validate() error {
	if !idPattern.MatchString(r.ID) || r.Games < 1 || r.Games > 2 || r.Game < 1 || r.Game > r.Games ||
		!validText(r.Champion, 40) || !validText(r.Focus, 80) || !validText(r.Prompt, 300) ||
		r.PromptVersion != 1 || !validText(r.Choice, 600) || !validText(r.Observation, 600) || !validText(r.Cue, 180) {
		return invalid
	}
	if (r.Opponent != "" && !validText(r.Opponent, 40)) ||
		(r.CS10 != nil && (*r.CS10 < 0 || *r.CS10 > 300)) ||
		(r.Result != "" && r.Result != "win" && r.Result != "loss") ||
		(r.Verdict != "" && r.Verdict != "keep" && r.Verdict != "change" && r.Verdict != "unsure") {
		return invalid
	}
	if e := r.Evidence; e != nil {
		if !validText(e.Name, 255) || strings.ContainsAny(e.Name, "/\\") || e.DurationMS <= 0 ||
			e.DurationMS > 86400000 || e.PointMS < 0 || e.PointMS > e.DurationMS {
			return invalid
		}
	}
	if r.Previous == "" {
		if r.Rating != "" || r.Recall != "" || r.Outcome != "" {
			return invalid
		}
	} else {
		if !idPattern.MatchString(r.Previous) || utf8.RuneCountInString(r.Recall) > 300 {
			return invalid
		}
		switch r.Rating {
		case "remembered", "partial":
			if !validText(r.Recall, 300) {
				return invalid
			}
		case "forgot":
		default:
			return invalid
		}
		switch r.Outcome {
		case "applied", "missed", "none", "unclear":
		default:
			return invalid
		}
	}
	return nil
}

func openJournal(path string) (*sql.DB, error) {
	db, err := sql.Open("sqlite", path)
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1)
	if err = migrate(db); err != nil {
		db.Close()
		return nil, err
	}
	return db, nil
}

func migrate(db *sql.DB) error {
	tx, err := db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var version int
	if err = tx.QueryRow("PRAGMA user_version").Scan(&version); err != nil {
		return err
	}
	switch version {
	case 0:
		_, err = tx.Exec(`CREATE TABLE sessions(
    seq INTEGER PRIMARY KEY, id TEXT UNIQUE NOT NULL,
    previous TEXT UNIQUE, saved_at TEXT NOT NULL, payload TEXT NOT NULL
  );
  PRAGMA user_version=1;`)
		if err != nil {
			return err
		}
	case 1:
	default:
		return fmt.Errorf("unsupported journal version %d", version)
	}
	return tx.Commit()
}

func history(db *sql.DB) ([]Entry, error) {
	rows, err := db.Query("SELECT payload, saved_at FROM sessions ORDER BY seq DESC")
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	entries := []Entry{}
	for rows.Next() {
		var item Entry
		var raw string
		if err = rows.Scan(&raw, &item.SavedAt); err != nil {
			return nil, err
		}
		if err = json.Unmarshal([]byte(raw), &item.Review); err != nil {
			return nil, err
		}
		entries = append(entries, item)
	}
	return entries, rows.Err()
}

func save(db *sql.DB, r Review) error {
	if err := r.validate(); err != nil {
		return err
	}
	raw, err := json.Marshal(r)
	if err != nil {
		return err
	}
	tx, err := db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var existing string
	err = tx.QueryRow("SELECT payload FROM sessions WHERE id=?", r.ID).Scan(&existing)
	if err == nil {
		if existing == string(raw) {
			return nil
		}
		return stale
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return err
	}
	// Check the head in the insert so that a second tab cannot branch the journal.
	result, err := tx.Exec(`INSERT INTO sessions(id,previous,saved_at,payload)
 SELECT ?,NULLIF(?,''),?,? WHERE COALESCE((SELECT id FROM sessions ORDER BY seq DESC LIMIT 1),'')=?`,
		r.ID, r.Previous, time.Now().UTC().Format(time.RFC3339Nano), string(raw), r.Previous)
	if err != nil {
		return err
	}
	n, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if n != 1 {
		return stale
	}
	return tx.Commit()
}

func clearJournal(db *sql.DB, expected string) error {
	if !idPattern.MatchString(expected) {
		return invalid
	}
	result, err := db.Exec("DELETE FROM sessions WHERE (SELECT id FROM sessions ORDER BY seq DESC LIMIT 1)=?", expected)
	if err != nil {
		return err
	}
	n, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if n == 0 {
		return stale
	}
	return nil
}
