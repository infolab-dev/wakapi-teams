package teams

import "testing"

func TestCreateRequiresOwner(t *testing.T) {
	if allowed("one", "two", Change{Action: "create", Value: "x"}) {
		t.Fatal("creation escaped owner check")
	}
	if !allowed("one", "one", Change{Action: "create", Value: "x"}) {
		t.Fatal("owner creation rejected")
	}
}
