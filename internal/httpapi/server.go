package httpapi

import (
	"context"
	"encoding/json/v2"
	"errors"
	"github.com/infolab-dev/wakapi-teams/internal/response"
	"log/slog"
	"mime"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/infolab-dev/wakapi-teams/internal/analytics"
	"github.com/infolab-dev/wakapi-teams/internal/config"
	"github.com/infolab-dev/wakapi-teams/web"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var ErrDB = errors.New("database configuration")

type app struct {
	db, source *pgxpool.Pool
	cfg        config.Config
	version    string
}

var send = response.Send

func decode(r *http.Request, v any) error {
	return json.UnmarshalRead(r.Body, v, json.MatchCaseInsensitiveNames(true))
}
func (a *app) health(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
	defer cancel()
	if a.db == nil || a.source == nil || a.db.Ping(ctx) != nil || a.source.Ping(ctx) != nil {
		send(w, 503, false)
		return
	}
	send(w, 200, map[string]string{"version": a.version})
}
func headers(c *gin.Context) {
	c.Header("Cache-Control", "no-store")
	c.Header("X-Content-Type-Options", "nosniff")
	c.Header("Referrer-Policy", "no-referrer")
	c.Header("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
	start := time.Now()
	defer func() {
		if recover() != nil {
			c.Abort()
			if !c.Writer.Written() {
				problem(c.Writer, 500)
			}
			slog.Error("handler panic", "route", c.FullPath())
		}
		if c.FullPath() != "/api/health" {
			slog.Info("request", "method", c.Request.Method, "route", c.FullPath(), "status", c.Writer.Status(), "ms", time.Since(start).Milliseconds())
		}
	}()
	c.Next()
}
func (a *app) protect(c *gin.Context) {
	if c.Request.Method != "POST" {
		return
	}
	typ, _, _ := mime.ParseMediaType(c.GetHeader("Content-Type"))
	if a.cfg.Public == "" || c.GetHeader("Origin") != a.cfg.Public || typ != "application/json" {
		c.Abort()
		problem(c.Writer, 403)
		return
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 8192)
}
func (a *app) authenticate(c *gin.Context) {
	user, hash, err := a.session(c.Request)
	if err != nil {
		c.Abort()
		if errors.Is(err, pgx.ErrNoRows) {
			problem(c.Writer, 401)
		} else {
			problem(c.Writer, 503)
		}
		return
	}
	c.Set("user", user)
	c.Set("digest", hash)
}
func member(f func(http.ResponseWriter, *http.Request, string)) gin.HandlerFunc {
	return func(c *gin.Context) { f(c.Writer, c.Request, c.GetString("user")) }
}
func (a *app) report(w http.ResponseWriter, r *http.Request, u string) {
	analytics.Service{DB: a.db, Source: a.source}.Report(w, r, u)
}
func (a *app) routes() http.Handler {
	m := gin.New()
	m.SetTrustedProxies(nil)
	m.RedirectTrailingSlash = false
	m.HandleMethodNotAllowed = true
	m.Use(headers)
	public := m.Group("/api", a.protect)
	public.GET("/health", gin.WrapF(a.health))
	public.GET("/wakapi-settings", func(c *gin.Context) { c.Redirect(302, a.cfg.Wakapi+"/settings") })
	public.GET("/v1/report", gin.WrapF(a.scheduledReport))
	public.POST("/login", gin.WrapF(a.login))
	private := public.Group("", a.authenticate)
	private.GET("/me", member(a.me))
	private.GET("/git", member(a.gitReport))
	private.GET("/report", member(a.report))
	private.POST("/logout", func(c *gin.Context) {
		_, e := a.db.Exec(c.Request.Context(), "DELETE FROM sessions WHERE digest=$1", c.MustGet("digest").([]byte))
		if e != nil {
			problem(c.Writer, 503)
			return
		}
		setCookie(c.Writer, "", -1)
		send(c.Writer, 200, true)
	})
	private.POST("/integration", member(a.integrate))
	private.POST("/price", member(a.price))
	private.POST("/dashboard", member(a.dashboard))
	private.POST("/team", member(a.change))
	static := gin.WrapH(http.FileServerFS(web.Files))
	m.GET("/", static)
	m.HEAD("/", static)
	m.GET("/dist/*asset", static)
	m.HEAD("/dist/*asset", static)
	m.NoRoute(func(c *gin.Context) { problem(c.Writer, 404) })
	return m
}
func Serve(ctx context.Context, c config.Config, db, src *pgxpool.Pool, version string) error {
	gin.SetMode(gin.ReleaseMode)
	a := app{db: db, source: src, cfg: c, version: version}
	if a.migrate() != nil {
		return errors.New("migration failed")
	}
	go a.worker(ctx)
	server := http.Server{Addr: ":8080", Handler: a.routes(), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 15 * time.Second, WriteTimeout: 30 * time.Second, IdleTimeout: 60 * time.Second}
	done := make(chan error, 1)
	go func() { done <- server.ListenAndServe() }()
	slog.Info("ready", "version", version)
	select {
	case <-ctx.Done():
		shutdown, cancel := context.WithTimeout(context.Background(), 25*time.Second)
		defer cancel()
		return server.Shutdown(shutdown)
	case err := <-done:
		return err
	}
}
