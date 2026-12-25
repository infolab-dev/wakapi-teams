package httpapi

import (
	"encoding/base64"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

const wakapiCookie = "wakapi_auth"

type loginRequest struct {
	Key      string `json:"key"`
	Username string `json:"username"`
	Password string `json:"password"`
}

func (d loginRequest) valid() bool {
	key, user, pass := strings.TrimSpace(d.Key), strings.TrimSpace(d.Username), d.Password
	if key != "" {
		return user == "" && pass == "" && len(key) >= 8 && len(key) <= 512
	}
	return user != "" && pass != "" && len(user) <= 255 && len(pass) <= 512 && !strings.ContainsAny(user+pass, "\r\n\x00")
}

func wakapiClient() *http.Client {
	return &http.Client{Timeout: 8 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
}

func (a *app) identify(r *http.Request, body loginRequest) (string, int) {
	if strings.TrimSpace(body.Key) != "" {
		return a.currentUser(r, "Authorization", "Basic "+base64.StdEncoding.EncodeToString([]byte(strings.TrimSpace(body.Key))))
	}
	cookie, code := a.wakapiLogin(r, strings.TrimSpace(body.Username), body.Password)
	if code != 0 {
		return "", code
	}
	return a.currentUser(r, "Cookie", wakapiCookie+"="+cookie)
}

func (a *app) wakapiLogin(r *http.Request, username, password string) (string, int) {
	form := url.Values{"username": {username}, "password": {password}}
	req, e := http.NewRequestWithContext(r.Context(), http.MethodPost, a.cfg.Wakapi+"/login", strings.NewReader(form.Encode()))
	if e != nil {
		return "", 503
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	res, e := wakapiClient().Do(req)
	if e != nil {
		return "", 502
	}
	defer res.Body.Close()
	_, _ = io.Copy(io.Discard, io.LimitReader(res.Body, 65536))
	if res.StatusCode >= 500 {
		return "", 502
	}
	for _, cookie := range res.Cookies() {
		if cookie.Name == wakapiCookie && cookie.Value != "" {
			return cookie.Value, 0
		}
	}
	return "", 401
}

func (a *app) currentUser(r *http.Request, header, value string) (string, int) {
	req, e := http.NewRequestWithContext(r.Context(), http.MethodGet, a.cfg.Wakapi+"/api/compat/wakatime/v1/users/current", nil)
	if e != nil {
		return "", 503
	}
	req.Header.Set(header, value)
	res, e := wakapiClient().Do(req)
	if e != nil {
		return "", 502
	}
	defer res.Body.Close()
	if res.StatusCode >= 500 {
		return "", 502
	}
	var info struct {
		Data struct {
			ID string `json:"id"`
		} `json:"data"`
	}
	if res.StatusCode != 200 || json.NewDecoder(io.LimitReader(res.Body, 65536)).Decode(&info) != nil || info.Data.ID == "" {
		return "", 401
	}
	return info.Data.ID, 0
}
