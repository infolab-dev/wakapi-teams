package httpapi

import (
	"os"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/goccy/go-yaml"
)

func TestOpenAPIRoutes(t *testing.T) {
	b, err := os.ReadFile("../../../docs/openapi.yaml")
	if err != nil {
		t.Fatal(err)
	}
	var spec struct {
		Paths map[string]map[string]any `yaml:"paths"`
	}
	if err = yaml.Unmarshal(b, &spec); err != nil {
		t.Fatal(err)
	}
	for _, route := range (&app{}).routes().(*gin.Engine).Routes() {
		if !strings.HasPrefix(route.Path, "/api/") {
			continue
		}
		method := strings.ToLower(route.Method)
		if _, ok := spec.Paths[route.Path][method]; !ok {
			t.Errorf("missing %s %s", method, route.Path)
		}
		delete(spec.Paths[route.Path], method)
	}
	for path, methods := range spec.Paths {
		if len(methods) > 0 {
			t.Errorf("unknown route %s", path)
		}
	}
}
