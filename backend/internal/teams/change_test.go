package teams

import "testing"

func TestCreateAllowedForAnyUser(t *testing.T) {
	if !allowed(Change{Action: "create", Value: "x"}) {
		t.Fatal("creation rejected")
	}
	if allowed(Change{Action: "invite", Value: "alex", Role: "viewer"}) {
		t.Fatal("viewer invite accepted")
	}
}
