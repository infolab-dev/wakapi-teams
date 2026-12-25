package httpapi

import (
	"context"
	"encoding/json/v2"
	"errors"
	"github.com/infolab-dev/wakapi-teams/backend/internal/git"
	"github.com/infolab-dev/wakapi-teams/backend/internal/response"
	"github.com/infolab-dev/wakapi-teams/backend/internal/store"
	"go.opentelemetry.io/otel"
	"go.opentelemetry.io/otel/attribute"
	"go.opentelemetry.io/otel/codes"
	"go.opentelemetry.io/otel/trace"
	"io/fs"
	"log/slog"
	"mime"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/infolab-dev/wakapi-teams/backend/internal/analytics"
	"github.com/infolab-dev/wakapi-teams/backend/internal/config"
	"github.com/infolab-dev/wakapi-teams/frontend"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type app struct {
	cache      *git.Cache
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
	team, _ := strconv.Atoi(r.URL.Query().Get("team"))
	days, _ := strconv.Atoi(r.URL.Query().Get("days"))
	result, err := analytics.Service{DB: a.db, Source: a.source}.Build(r.Context(), u, analytics.Query{
		Team: team, Days: days, Period: r.URL.Query().Get("period"), Ending: r.URL.Query().Get("ending"),
	})
	if err != nil {
		var fault analytics.Fault
		if errors.As(err, &fault) {
			response.Problem(w, fault.Code)
			return
		}
		response.Problem(w, 503)
		return
	}
	response.Send(w, 200, result)
}
func (a *app) routes() http.Handler {
	m := gin.New()
	m.SetTrustedProxies(nil)
	m.RedirectTrailingSlash = false
	m.HandleMethodNotAllowed = true
	m.Use(func(c *gin.Context) {
		if c.FullPath() == "/api/health" || c.FullPath() == "" {
			return
		}
		ctx, span := otel.Tracer("httpapi").Start(c.Request.Context(), c.Request.Method+" "+c.FullPath(), trace.WithSpanKind(trace.SpanKindServer))
		defer span.End()
		c.Request = c.Request.WithContext(ctx)
		c.Next()
		status := c.Writer.Status()
		span.SetAttributes(attribute.Int("http.response.status_code", status), attribute.String("http.route", c.FullPath()))
		if status >= 500 {
			span.SetStatus(codes.Error, "server error")
		}
	}, headers)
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
		e := store.New(a.db).EndSession(c.Request.Context(), c.MustGet("digest").([]byte))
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
	m.GET("/", spa)
	m.HEAD("/", spa)
	m.NoRoute(func(c *gin.Context) {
		if strings.HasPrefix(c.Request.URL.Path, "/api/") {
			problem(c.Writer, 404)
			return
		}
		spa(c)
	})
	return m
}
func distFS() fs.FS {
	dist, err := fs.Sub(frontend.Files, "dist")
	if err != nil {
		return frontend.Files
	}
	return dist
}
func spa(c *gin.Context) {
	dist := distFS()
	name := strings.TrimPrefix(c.Request.URL.Path, "/")
	if name == "" {
		name = "index.html"
	}
	if file, err := dist.Open(name); err == nil {
		info, statErr := file.Stat()
		file.Close()
		if statErr == nil && !info.IsDir() {
			http.ServeFileFS(c.Writer, c.Request, dist, name)
			return
		}
	}
	if c.Request.Method != http.MethodGet && c.Request.Method != http.MethodHead {
		problem(c.Writer, 404)
		return
	}
	http.ServeFileFS(c.Writer, c.Request, dist, "index.html")
}
func Serve(ctx context.Context, c config.Config, db, src *pgxpool.Pool, version string) error {
	gin.SetMode(gin.ReleaseMode)
	cache, err := git.NewCache()
	if err != nil {
		return errors.New("cache initialization failed")
	}
	defer cache.Close()
	a := app{cache: cache, db: db, source: src, cfg: c, version: version}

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
