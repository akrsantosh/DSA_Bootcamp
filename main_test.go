package main

import (
	"bytes"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func testApplication(t *testing.T) *application {
	t.Helper()
	dataDir := t.TempDir()
	store, err := newStateStore(filepath.Join(dataDir, "state.json"))
	if err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Join(dataDir, "uploads"), 0700); err != nil {
		t.Fatal(err)
	}
	return &application{dataDir: dataDir, store: store, client: http.DefaultClient, oauth: make(map[string]oauthAttempt)}
}

func requestJSON(t *testing.T, handler http.Handler, method, path string, body any) *httptest.ResponseRecorder {
	t.Helper()
	var raw []byte
	if body != nil {
		var err error
		raw, err = json.Marshal(body)
		if err != nil {
			t.Fatal(err)
		}
	}
	req := httptest.NewRequest(method, path, bytes.NewReader(raw))
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	recorder := httptest.NewRecorder()
	handler.ServeHTTP(recorder, req)
	return recorder
}

func TestPostsPersistAndPublishingIsNotFaked(t *testing.T) {
	app := testApplication(t)
	handler := app.routes()
	future := time.Now().Add(time.Hour).UTC()
	scheduled := requestJSON(t, handler, http.MethodPost, "/api/posts", map[string]any{
		"title": "Scheduled drop", "channels": []string{"Instagram"}, "action": "schedule", "scheduledAt": future,
	})
	if scheduled.Code != http.StatusCreated {
		t.Fatalf("schedule returned %d: %s", scheduled.Code, scheduled.Body.String())
	}
	var saved post
	if err := json.Unmarshal(scheduled.Body.Bytes(), &saved); err != nil {
		t.Fatal(err)
	}
	if saved.Status != "scheduled" || saved.ScheduledAt == nil || !saved.ScheduledAt.Equal(future) {
		t.Fatalf("unexpected scheduled post: %+v", saved)
	}

	publish := requestJSON(t, handler, http.MethodPost, "/api/posts", map[string]any{
		"title": "Do not fake this", "channels": []string{"Instagram"}, "action": "publish",
	})
	if publish.Code != http.StatusNotImplemented {
		t.Fatalf("publish returned %d, want explicit 501: %s", publish.Code, publish.Body.String())
	}

	reloaded, err := newStateStore(app.store.path)
	if err != nil {
		t.Fatal(err)
	}
	if len(reloaded.data.Posts) != 1 || reloaded.data.Posts[0].ID != saved.ID {
		t.Fatalf("scheduled post was not persisted: %+v", reloaded.data.Posts)
	}
}

func TestMediaUploadListAndDelete(t *testing.T) {
	app := testApplication(t)
	handler := app.routes()
	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	part, err := writer.CreateFormFile("file", "creator.png")
	if err != nil {
		t.Fatal(err)
	}
	png := []byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n', 0, 0, 0, 0}
	if _, err := part.Write(png); err != nil {
		t.Fatal(err)
	}
	if err := writer.Close(); err != nil {
		t.Fatal(err)
	}
	req := httptest.NewRequest(http.MethodPost, "/api/media", &body)
	req.Header.Set("Content-Type", writer.FormDataContentType())
	upload := httptest.NewRecorder()
	handler.ServeHTTP(upload, req)
	if upload.Code != http.StatusCreated {
		t.Fatalf("upload returned %d: %s", upload.Code, upload.Body.String())
	}
	var asset struct {
		ID string `json:"id"`
	}
	if err := json.Unmarshal(upload.Body.Bytes(), &asset); err != nil {
		t.Fatal(err)
	}
	if asset.ID == "" {
		t.Fatal("upload did not return an asset id")
	}
	reloaded, err := newStateStore(app.store.path)
	if err != nil {
		t.Fatal(err)
	}
	if reloaded.data.Media[asset.ID].FileName == "" {
		t.Fatal("uploaded file path was not persisted")
	}
	app.store = reloaded
	list := requestJSON(t, handler, http.MethodGet, "/api/media", nil)
	if list.Code != http.StatusOK || !strings.Contains(list.Body.String(), asset.ID) {
		t.Fatalf("uploaded asset missing from library: %d %s", list.Code, list.Body.String())
	}
	if strings.Contains(list.Body.String(), "fileName") {
		t.Fatal("internal storage filename was exposed by the media API")
	}
	if media := requestJSON(t, handler, http.MethodGet, "/media/"+asset.ID, nil); media.Code != http.StatusOK {
		t.Fatalf("persisted media could not be served: %d", media.Code)
	}
	if remove := requestJSON(t, handler, http.MethodDelete, "/api/media/"+asset.ID, nil); remove.Code != http.StatusNoContent {
		t.Fatalf("delete returned %d: %s", remove.Code, remove.Body.String())
	}
	if list := requestJSON(t, handler, http.MethodGet, "/api/media", nil); list.Code != http.StatusOK || strings.Contains(list.Body.String(), asset.ID) {
		t.Fatalf("deleted asset still appears: %d %s", list.Code, list.Body.String())
	}
}

func TestMediaInSavedPostCannotBeDeleted(t *testing.T) {
	app := testApplication(t)
	id := "asset-id"
	if err := app.store.update(func(state *persistedState) error {
		state.Media[id] = mediaAsset{ID: id, FileName: "asset.png", Name: "asset.png"}
		state.Posts = append(state.Posts, post{ID: "post-id", MediaID: id})
		return nil
	}); err != nil {
		t.Fatal(err)
	}
	response := requestJSON(t, app.routes(), http.MethodDelete, "/api/media/"+id, nil)
	if response.Code != http.StatusConflict {
		t.Fatalf("delete returned %d, want 409: %s", response.Code, response.Body.String())
	}
	app.store.read(func(state persistedState) {
		if _, ok := state.Media[id]; !ok {
			t.Fatal("media reference was removed despite the conflict")
		}
	})
}

func TestSettingsPartialUpdatePreservesExistingFields(t *testing.T) {
	app := testApplication(t)
	handler := app.routes()
	tags := "#studio"
	enabled := true
	first := requestJSON(t, handler, http.MethodPut, "/api/settings", creatorSettings{DefaultTags: &tags, AutoWaveforms: &enabled})
	if first.Code != http.StatusOK {
		t.Fatalf("first settings update returned %d: %s", first.Code, first.Body.String())
	}
	disabled := false
	second := requestJSON(t, handler, http.MethodPut, "/api/settings", creatorSettings{CrossPost: &disabled})
	if second.Code != http.StatusOK {
		t.Fatalf("partial settings update returned %d: %s", second.Code, second.Body.String())
	}
	app.store.read(func(state persistedState) {
		if state.Settings.DefaultTags == nil || *state.Settings.DefaultTags != tags ||
			state.Settings.AutoWaveforms == nil || !*state.Settings.AutoWaveforms ||
			state.Settings.CrossPost == nil || *state.Settings.CrossPost {
			t.Fatalf("partial settings update lost existing values: %+v", state.Settings)
		}
	})
}
