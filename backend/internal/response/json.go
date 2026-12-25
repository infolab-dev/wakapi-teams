package response

import (
	"encoding/json/v2"
	"log/slog"
	"net/http"
)

func Send(w http.ResponseWriter, n int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(n)
	if err := json.MarshalWrite(w, v); err != nil {
		slog.Warn("response interrupted")
	}
}
func Problem(w http.ResponseWriter, n int) {
	Send(w, n, map[string]string{"error": http.StatusText(n)})
}
