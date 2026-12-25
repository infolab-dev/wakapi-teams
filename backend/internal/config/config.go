package config

import (
	"errors"
	"net/url"

	"github.com/caarlos0/env/v11"
	"github.com/go-playground/validator/v10"
)

var ErrDatabase = errors.New("database configuration")

type Config struct {
	Database         string `env:"DATABASE_URL" validate:"required"`
	Source           string `env:"SOURCE_URL" validate:"required"`
	Public           string `env:"PUBLIC_URL" validate:"required"`
	Wakapi           string `env:"WAKAPI_URL" validate:"required"`
	Owner            string `env:"OWNER" validate:"required"`
	GitSources       string `env:"GIT_SOURCES"`
	PublicRepository string `env:"PUBLIC_REPOSITORY"`
}

func Load() (Config, error) {
	var c Config
	if env.Parse(&c) != nil || validator.New().Struct(c) != nil {
		return Config{}, errors.New("missing backend configuration")
	}
	for _, origin := range []string{c.Public, c.Wakapi} {
		u, e := url.Parse(origin)
		if e != nil || u.Scheme != "https" || u.Hostname() == "" || u.User != nil || u.Path != "" || u.RawQuery != "" || u.Fragment != "" {
			return Config{}, errors.New("expected HTTPS origins")
		}
	}
	return c, nil
}

func DatabaseURL() (string, error) {
	var c struct {
		Database string `env:"DATABASE_URL" validate:"required"`
	}
	if env.Parse(&c) != nil || validator.New().Struct(c) != nil {
		return "", ErrDatabase
	}
	return c.Database, nil
}
