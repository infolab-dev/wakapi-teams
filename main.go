package main

import (
	"context"
	"embed"
	"encoding/json"
	"github.com/jackc/pgx/v5/pgxpool"
	"io/fs"
	"log"
	"net/http"
	"os"
	"time"
)

var version = "local"

//go:embed web/index.html web/dist
var files embed.FS

type app struct{ db, source *pgxpool.Pool }

func send(w http.ResponseWriter, n int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(n)
	json.NewEncoder(w).Encode(v)
}
func (a *app) routes() http.Handler {
	m := http.NewServeMux()
	m.HandleFunc("GET /api/health", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		if a.db == nil || a.db.Ping(ctx) != nil || a.source.Ping(ctx) != nil {
			send(w, 503, false)
			return
		}
		send(w, 200, map[string]string{"version": version})
	})
	m.HandleFunc("GET /api/wakapi-settings", func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, os.Getenv("WAKAPI_URL")+"/settings", http.StatusFound)
	})
	m.HandleFunc("GET /api/", a.api)
	m.HandleFunc("POST /api/", a.api)
	root, _ := fs.Sub(files, "web")
	m.Handle("GET /", http.FileServerFS(root))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
		m.ServeHTTP(w, r)
	})
}
func main() {
	if len(os.Args) > 1 && os.Args[1] == "health" {
		c := http.Client{Timeout: 3 * time.Second}
		r, e := c.Get("http://127.0.0.1:8080/api/health")
		if e != nil || r.StatusCode != 200 {
			os.Exit(1)
		}
		return
	}
	db, e := pgxpool.New(context.Background(), os.Getenv("DATABASE_URL"))
	if e != nil {
		log.Fatal("database configuration")
	}
	defer db.Close()
	source, e := pgxpool.New(context.Background(), os.Getenv("SOURCE_URL"))
	if e != nil {
		log.Fatal("source configuration")
	}
	defer source.Close()
	a := app{db: db, source: source}
	if a.migrate() != nil {
		log.Fatal("migration failed")
	}
	go a.worker()
	s := http.Server{Addr: ":8080", Handler: a.routes(), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 15 * time.Second, WriteTimeout: 30 * time.Second, IdleTimeout: 60 * time.Second}
	log.Fatal(s.ListenAndServe())
}
