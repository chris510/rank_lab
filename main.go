package main

import (
	"crypto/rand"
	"database/sql"
	"embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

//go:embed web
var assets embed.FS

func main() {
	data := flag.String("data", "", "directory for the private journal")
	launch := flag.Bool("open", runtime.GOOS == "windows" || runtime.GOOS == "darwin", "open the practice tab")
	flag.Parse()
	if *data == "" {
		dir, err := os.UserConfigDir()
		if err != nil {
			log.Fatal(err)
		}
		*data = filepath.Join(dir, "RankLab")
	}
	if err := os.MkdirAll(*data, 0700); err != nil {
		log.Fatal(err)
	}
	db, err := openJournal(filepath.Join(*data, "ranklab.sqlite"))
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()
	listener, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		log.Fatal(err)
	}
	host := listener.Addr().String()
	var key [32]byte
	if _, err := rand.Read(key[:]); err != nil {
		log.Fatal(err)
	}
	server := http.Server{Handler: app(db, host, hex.EncodeToString(key[:])), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 10 * time.Second, WriteTimeout: 30 * time.Second, IdleTimeout: 30 * time.Second}
	fmt.Printf("Open http://%s in your browser. Press Ctrl+C to stop.\n", host)
	if *launch && (runtime.GOOS == "windows" || runtime.GOOS == "darwin") {
		// The URL only contains the loopback address and a system-assigned port.
		go func() {
			url := "http://" + host + "/"
			command := exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", url)
			if runtime.GOOS == "darwin" {
				command = exec.Command("/usr/bin/open", url)
			}
			if err := command.Run(); err != nil {
				log.Print("Open the address above in your browser.")
			}
		}()
	}
	log.Fatal(server.Serve(listener))
}

func app(db *sql.DB, host, key string) http.Handler {
	return appWithTracker(db, host, key, &tracker{read: leagueReader()})
}

func appWithTracker(db *sql.DB, host, key string, league *tracker) http.Handler {
	root, err := fs.Sub(assets, "web")
	if err != nil {
		panic(err)
	}
	files := http.FileServer(http.FS(root))

	html, err := fs.ReadFile(root, "index.html")
	if err != nil {
		panic(err)
	}
	page := strings.Replace(string(html), "__TOKEN__", key, 1)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Cache-Control", "no-store")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Content-Security-Policy", "default-src 'self'; media-src blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'")
		if r.Host != host || (r.Header.Get("Origin") != "" && r.Header.Get("Origin") != "http://"+host) {
			http.Error(w, "Forbidden", 403)
			return
		}
		switch r.URL.Path {
		case "/sessions", "/league":
			if r.Header.Get("X-RankLab") != key || (r.Method != "GET" && r.Header.Get("Origin") != "http://"+host) {
				http.Error(w, "Forbidden", 403)
				return
			}
			if r.URL.Path == "/league" {
				league.ServeHTTP(w, r)
				return
			}
			journalAPI(w, r, db)
		case "/":
			h.Set("Content-Type", "text/html; charset=utf-8")
			io.WriteString(w, page)
		case "/app.js", "/progress.mjs", "/frames.mjs", "/recorder.mjs", "/storage.mjs", "/moments.mjs":
			h.Set("Content-Type", "text/javascript; charset=utf-8")
			files.ServeHTTP(w, r)
		case "/styles.css", "/ridge.svg":
			files.ServeHTTP(w, r)
		default:
			http.NotFound(w, r)
		}
	})
}

func decode(w http.ResponseWriter, r *http.Request, v any) error {
	d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 24<<10))
	d.DisallowUnknownFields()
	if d.Decode(v) != nil || d.Decode(new(any)) != io.EOF {
		return invalid
	}
	return nil
}

func journalAPI(w http.ResponseWriter, r *http.Request, db *sql.DB) {
	var err error
	switch r.Method {
	case "GET":
		var rows []Entry
		rows, err = history(db)
		if err == nil {
			w.Header().Set("Content-Type", "application/json")
			json.NewEncoder(w).Encode(rows)
			return
		}
	case "POST":
		var review Review
		if err = decode(w, r, &review); err == nil {
			err = save(db, review)
		}
	case "DELETE":
		var request struct{ Head string }
		if err = decode(w, r, &request); err == nil {
			err = clearJournal(db, request.Head)
		}
	default:
		http.Error(w, "Method not allowed", 405)
		return
	}
	switch err {
	case nil:
		w.WriteHeader(http.StatusNoContent)
	case invalid:
		http.Error(w, err.Error(), 400)
	case stale:
		http.Error(w, err.Error(), 409)
	default:
		if !errors.Is(err, r.Context().Err()) {
			log.Print("Journal operation failed")
		}
		http.Error(w, "Could not access your journal. Check storage and retry.", 500)
	}
}
