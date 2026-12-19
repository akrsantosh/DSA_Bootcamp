package main

import (
	"bytes"
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
)

const maxUploadSize = 100 << 20

type persistedState struct {
	Connections map[string]encryptedToken `json:"connections"`
	Posts       []post                    `json:"posts"`
	Media       map[string]mediaAsset     `json:"media"`
	Settings    creatorSettings           `json:"settings"`
}

type creatorSettings struct {
	DefaultTags   *string `json:"defaultTags"`
	AutoWaveforms *bool   `json:"autoWaveforms"`
	CrossPost     *bool   `json:"crossPost"`
}

type encryptedToken struct {
	Value     string    `json:"value"`
	UpdatedAt time.Time `json:"updatedAt"`
}

type post struct {
	ID          string     `json:"id"`
	Title       string     `json:"title"`
	Caption     string     `json:"caption"`
	Format      string     `json:"format"`
	Channels    []string   `json:"channels"`
	MediaID     string     `json:"mediaId,omitempty"`
	Status      string     `json:"status"`
	ScheduledAt *time.Time `json:"scheduledAt,omitempty"`
	CreatedAt   time.Time  `json:"createdAt"`
}

type mediaAsset struct {
	ID          string    `json:"id"`
	Name        string    `json:"name"`
	FileName    string    `json:"fileName"`
	ContentType string    `json:"contentType"`
	Size        int64     `json:"size"`
	CreatedAt   time.Time `json:"createdAt"`
}

type oauthProvider struct {
	ClientID     string
	ClientSecret string
	AuthorizeURL string
	TokenURL     string
	Scopes       []string
	RedirectURL  string
	Missing      []string
}

type oauthAttempt struct {
	Provider string
	Expires  time.Time
}

type application struct {
	dataDir string
	store   *stateStore
	client  *http.Client
	oauthMu sync.Mutex
	oauth   map[string]oauthAttempt
}

type stateStore struct {
	mu   sync.Mutex
	path string
	data persistedState
}

func main() {
	dataDir := envOr("CLIPCRAFT_DATA_DIR", "data")
	if err := os.MkdirAll(filepath.Join(dataDir, "uploads"), 0700); err != nil {
		log.Fatal(err)
	}

	store, err := newStateStore(filepath.Join(dataDir, "state.json"))
	if err != nil {
		log.Fatal(err)
	}
	app := &application{
		dataDir: dataDir,
		store:   store,
		client:  &http.Client{Timeout: 15 * time.Second},
		oauth:   make(map[string]oauthAttempt),
	}

	addr := envOr("CLIPCRAFT_ADDR", "127.0.0.1:8080")
	log.Printf("ClipCraft listening on http://%s", addr)
	log.Fatal(http.ListenAndServe(addr, app.routes()))
}

func newStateStore(path string) (*stateStore, error) {
	s := &stateStore{path: path, data: emptyState()}
	b, err := os.ReadFile(path)
	if errors.Is(err, os.ErrNotExist) {
		return s, nil
	}
	if err != nil {
		return nil, err
	}
	if err := json.Unmarshal(b, &s.data); err != nil {
		return nil, fmt.Errorf("read state file: %w", err)
	}
	s.normalize()
	return s, nil
}

func emptyState() persistedState {
	return persistedState{
		Connections: make(map[string]encryptedToken),
		Posts:       []post{},
		Media:       make(map[string]mediaAsset),
	}
}

func (s *stateStore) normalize() {
	if s.data.Connections == nil {
		s.data.Connections = make(map[string]encryptedToken)
	}
	if s.data.Posts == nil {
		s.data.Posts = []post{}
	}
	if s.data.Media == nil {
		s.data.Media = make(map[string]mediaAsset)
	}
}

func (s *stateStore) update(fn func(*persistedState) error) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	copyData, err := json.Marshal(s.data)
	if err != nil {
		return err
	}
	var next persistedState
	if err := json.Unmarshal(copyData, &next); err != nil {
		return err
	}
	if err := fn(&next); err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(s.path), 0700); err != nil {
		return err
	}
	b, err := json.MarshalIndent(next, "", "  ")
	if err != nil {
		return err
	}
	tmp := s.path + ".tmp"
	if err := os.WriteFile(tmp, b, 0600); err != nil {
		return err
	}
	if err := os.Rename(tmp, s.path); err != nil {
		_ = os.Remove(tmp)
		return err
	}
	s.data = next
	return nil
}

func (s *stateStore) read(fn func(persistedState)) {
	s.mu.Lock()
	defer s.mu.Unlock()
	fn(s.data)
}

func (a *application) routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/api/health", a.health)
	mux.HandleFunc("/api/platforms", a.platforms)
	mux.HandleFunc("/api/platforms/", a.platformAction)
	mux.HandleFunc("/api/posts", a.posts)
	mux.HandleFunc("/api/posts/", a.postAction)
	mux.HandleFunc("/api/media", a.uploadMedia)
	mux.HandleFunc("/api/media/", a.mediaAction)
	mux.HandleFunc("/media/", a.serveMedia)
	mux.HandleFunc("/api/settings", a.settings)
	mux.HandleFunc("/oauth/callback/", a.oauthCallback)
	mux.HandleFunc("/", a.serveStatic)
	return securityHeaders(mux)
}

func securityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
		w.Header().Set("X-Frame-Options", "DENY")
		if r.Method != http.MethodGet && r.Method != http.MethodHead && r.Method != http.MethodOptions {
			origin := r.Header.Get("Origin")
			if origin != "" {
				parsed, err := url.Parse(origin)
				scheme := "http"
				if r.TLS != nil {
					scheme = "https"
				}
				if err != nil || parsed.Host != r.Host || parsed.Scheme != scheme || parsed.Path != "" || parsed.RawQuery != "" {
					writeError(w, http.StatusForbidden, "Cross-origin changes are not allowed.")
					return
				}
			}
		}
		next.ServeHTTP(w, r)
	})
}

func (a *application) health(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		methodNotAllowed(w)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (a *application) platforms(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		methodNotAllowed(w)
		return
	}
	names := []string{"instagram", "facebook", "youtube", "snapchat"}
	result := make([]map[string]any, 0, len(names))
	a.store.read(func(state persistedState) {
		for _, name := range names {
			provider := providerFor(name)
			config := a.providerConfig(provider)
			_, connected := state.Connections[provider]
			result = append(result, map[string]any{
				"name":      name,
				"provider":  provider,
				"connected": connected,
				"ready":     len(config.Missing) == 0,
				"missing":   config.Missing,
			})
		}
	})
	writeJSON(w, http.StatusOK, result)
}

func (a *application) platformAction(w http.ResponseWriter, r *http.Request) {
	parts := strings.Split(strings.Trim(strings.TrimPrefix(r.URL.Path, "/api/platforms/"), "/"), "/")
	if len(parts) != 2 || parts[1] != "connect" && parts[1] != "disconnect" {
		http.NotFound(w, r)
		return
	}
	name := strings.ToLower(parts[0])
	if !validPlatform(name) {
		http.NotFound(w, r)
		return
	}
	provider := providerFor(name)
	switch parts[1] {
	case "connect":
		if r.Method != http.MethodGet {
			methodNotAllowed(w)
			return
		}
		a.startOAuth(w, r, provider)
	case "disconnect":
		if r.Method != http.MethodPost {
			methodNotAllowed(w)
			return
		}
		if err := a.store.update(func(state *persistedState) error {
			delete(state.Connections, provider)
			return nil
		}); err != nil {
			writeError(w, http.StatusInternalServerError, "Could not save the disconnection.")
			return
		}
		writeJSON(w, http.StatusOK, map[string]string{"status": "disconnected"})
	}
}

func (a *application) startOAuth(w http.ResponseWriter, r *http.Request, provider string) {
	config := a.providerConfig(provider)
	if len(config.Missing) != 0 {
		writeJSON(w, http.StatusServiceUnavailable, map[string]any{
			"error":   "This channel is not configured yet.",
			"missing": config.Missing,
		})
		return
	}
	if _, err := a.encryptionKey(); err != nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": err.Error()})
		return
	}
	state, err := randomID()
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Could not start the connection flow.")
		return
	}
	a.oauthMu.Lock()
	now := time.Now()
	for key, attempt := range a.oauth {
		if now.After(attempt.Expires) {
			delete(a.oauth, key)
		}
	}
	a.oauth[state] = oauthAttempt{Provider: provider, Expires: now.Add(10 * time.Minute)}
	a.oauthMu.Unlock()

	query := url.Values{}
	query.Set("client_id", config.ClientID)
	query.Set("redirect_uri", config.RedirectURL)
	query.Set("response_type", "code")
	query.Set("state", state)
	if provider == "youtube" {
		query.Set("access_type", "offline")
		query.Set("prompt", "consent")
	}
	if len(config.Scopes) > 0 {
		query.Set("scope", strings.Join(config.Scopes, " "))
	}
	http.Redirect(w, r, config.AuthorizeURL+"?"+query.Encode(), http.StatusFound)
}

func (a *application) oauthCallback(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		methodNotAllowed(w)
		return
	}
	provider := strings.TrimPrefix(r.URL.Path, "/oauth/callback/")
	a.oauthMu.Lock()
	attempt, ok := a.oauth[r.URL.Query().Get("state")]
	delete(a.oauth, r.URL.Query().Get("state"))
	a.oauthMu.Unlock()
	if !ok || attempt.Provider != provider || time.Now().After(attempt.Expires) {
		http.Error(w, "The connection request expired or could not be verified. Please try again.", http.StatusBadRequest)
		return
	}
	if errMessage := r.URL.Query().Get("error"); errMessage != "" {
		http.Redirect(w, r, "/channel_connections_settings/code.html?connection=cancelled", http.StatusSeeOther)
		return
	}
	code := r.URL.Query().Get("code")
	if code == "" {
		http.Error(w, "The platform did not return an authorization code.", http.StatusBadRequest)
		return
	}
	config := a.providerConfig(provider)
	form := url.Values{
		"client_id":     {config.ClientID},
		"client_secret": {config.ClientSecret},
		"redirect_uri":  {config.RedirectURL},
		"grant_type":    {"authorization_code"},
		"code":          {code},
	}
	ctx, cancel := context.WithTimeout(r.Context(), 15*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, config.TokenURL, strings.NewReader(form.Encode()))
	if err != nil {
		http.Error(w, "Could not prepare the platform token request.", http.StatusInternalServerError)
		return
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	response, err := a.client.Do(req)
	if err != nil {
		http.Error(w, "Could not exchange the authorization code. Check the server logs and platform configuration.", http.StatusBadGateway)
		return
	}
	defer response.Body.Close()
	if response.StatusCode < 200 || response.StatusCode >= 300 {
		http.Error(w, "The platform rejected the token exchange. Check app credentials, callback URL, and scopes.", http.StatusBadGateway)
		return
	}
	var token map[string]json.RawMessage
	if err := json.NewDecoder(io.LimitReader(response.Body, 1<<20)).Decode(&token); err != nil {
		http.Error(w, "The platform returned an unreadable token response.", http.StatusBadGateway)
		return
	}
	accessToken := strings.Trim(string(token["access_token"]), `"`)
	if accessToken == "" || accessToken == "null" {
		http.Error(w, "The platform response did not contain an access token.", http.StatusBadGateway)
		return
	}
	sealed, err := a.sealToken(token)
	if err != nil {
		http.Error(w, "Could not securely store the platform token.", http.StatusInternalServerError)
		return
	}
	if err := a.store.update(func(state *persistedState) error {
		state.Connections[provider] = encryptedToken{Value: sealed, UpdatedAt: time.Now().UTC()}
		return nil
	}); err != nil {
		http.Error(w, "Could not save the platform connection.", http.StatusInternalServerError)
		return
	}
	http.Redirect(w, r, "/channel_connections_settings/code.html?connection=connected", http.StatusSeeOther)
}

func (a *application) posts(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		a.store.read(func(state persistedState) { writeJSON(w, http.StatusOK, state.Posts) })
	case http.MethodPost:
		r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
		var input struct {
			Title       string     `json:"title"`
			Caption     string     `json:"caption"`
			Format      string     `json:"format"`
			Channels    []string   `json:"channels"`
			MediaID     string     `json:"mediaId"`
			Action      string     `json:"action"`
			ScheduledAt *time.Time `json:"scheduledAt"`
		}
		if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
			writeError(w, http.StatusBadRequest, "Provide valid post details.")
			return
		}
		if input.Action == "publish" {
			writeError(w, http.StatusNotImplemented, "Live publishing is not enabled. Configure and approve each platform's publishing API before publishing.")
			return
		}
		if strings.TrimSpace(input.Title) == "" || len(input.Channels) == 0 {
			writeError(w, http.StatusBadRequest, "A title and at least one channel are required.")
			return
		}
		if input.Action != "draft" && input.Action != "schedule" {
			writeError(w, http.StatusBadRequest, "Action must be draft or schedule.")
			return
		}
		if input.Action == "schedule" && (input.ScheduledAt == nil || !input.ScheduledAt.After(time.Now())) {
			writeError(w, http.StatusBadRequest, "Choose a future date and time to schedule this post.")
			return
		}
		for _, name := range input.Channels {
			if !validPlatform(strings.ToLower(name)) {
				writeError(w, http.StatusBadRequest, "One or more selected channels are not supported.")
				return
			}
		}
		id, err := randomID()
		if err != nil {
			writeError(w, http.StatusInternalServerError, "Could not create the post.")
			return
		}
		item := post{
			ID: id, Title: strings.TrimSpace(input.Title), Caption: strings.TrimSpace(input.Caption),
			Format: input.Format, Channels: input.Channels, MediaID: input.MediaID,
			Status: input.Action, ScheduledAt: input.ScheduledAt, CreatedAt: time.Now().UTC(),
		}
		if input.Action == "schedule" {
			item.Status = "scheduled"
		}
		if err := a.store.update(func(state *persistedState) error {
			if input.MediaID != "" {
				if _, exists := state.Media[input.MediaID]; !exists {
					return errors.New("media not found")
				}
			}
			state.Posts = append([]post{item}, state.Posts...)
			return nil
		}); err != nil {
			if err.Error() == "media not found" {
				writeError(w, http.StatusBadRequest, "The selected media could not be found.")
				return
			}
			writeError(w, http.StatusInternalServerError, "Could not save the post.")
			return
		}
		writeJSON(w, http.StatusCreated, item)
	default:
		methodNotAllowed(w)
	}
}

func (a *application) postAction(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodDelete {
		methodNotAllowed(w)
		return
	}
	id := strings.TrimPrefix(r.URL.Path, "/api/posts/")
	if id == "" || strings.Contains(id, "/") {
		http.NotFound(w, r)
		return
	}
	found := false
	err := a.store.update(func(state *persistedState) error {
		posts := make([]post, 0, len(state.Posts))
		for _, item := range state.Posts {
			if item.ID == id {
				found = true
				continue
			}
			posts = append(posts, item)
		}
		state.Posts = posts
		return nil
	})
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Could not update the post queue.")
		return
	}
	if !found {
		http.NotFound(w, r)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (a *application) uploadMedia(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodGet {
		assets := make([]mediaAsset, 0)
		a.store.read(func(state persistedState) {
			for _, asset := range state.Media {
				assets = append(assets, asset)
			}
		})
		sort.Slice(assets, func(i, j int) bool { return assets[i].CreatedAt.After(assets[j].CreatedAt) })
		result := make([]map[string]any, 0, len(assets))
		for _, asset := range assets {
			result = append(result, map[string]any{
				"id": asset.ID, "name": asset.Name, "contentType": asset.ContentType,
				"size": asset.Size, "createdAt": asset.CreatedAt, "url": "/media/" + asset.ID,
			})
		}
		writeJSON(w, http.StatusOK, result)
		return
	}
	if r.Method != http.MethodPost {
		methodNotAllowed(w)
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, maxUploadSize+(1<<20))
	if err := r.ParseMultipartForm(10 << 20); err != nil {
		writeError(w, http.StatusRequestEntityTooLarge, "Choose a file smaller than 100 MB.")
		return
	}
	if r.MultipartForm != nil {
		defer r.MultipartForm.RemoveAll()
	}
	file, header, err := r.FormFile("file")
	if err != nil {
		writeError(w, http.StatusBadRequest, "Choose a media file to upload.")
		return
	}
	defer file.Close()
	id, err := randomID()
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Could not create the media asset.")
		return
	}
	ext := filepath.Ext(filepath.Base(header.Filename))
	if len(ext) > 12 || strings.ContainsAny(ext, `/\`) {
		ext = ""
	}
	name := id + ext
	path := filepath.Join(a.dataDir, "uploads", name)
	out, err := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Could not store the media file.")
		return
	}
	head := make([]byte, 512)
	n, readErr := io.ReadFull(file, head)
	if readErr != nil && readErr != io.EOF && readErr != io.ErrUnexpectedEOF {
		out.Close()
		_ = os.Remove(path)
		writeError(w, http.StatusBadRequest, "Could not read the selected media file.")
		return
	}
	contentType := http.DetectContentType(head[:n])
	if !strings.HasPrefix(contentType, "image/") && !strings.HasPrefix(contentType, "video/") && !strings.HasPrefix(contentType, "audio/") {
		out.Close()
		_ = os.Remove(path)
		writeError(w, http.StatusUnsupportedMediaType, "Upload an image, video, or audio file.")
		return
	}
	written, copyErr := io.Copy(out, io.MultiReader(bytes.NewReader(head[:n]), file))
	closeErr := out.Close()
	if copyErr != nil || closeErr != nil {
		_ = os.Remove(path)
		writeError(w, http.StatusInternalServerError, "Could not finish saving the media file.")
		return
	}
	asset := mediaAsset{
		ID: id, Name: filepath.Base(header.Filename), FileName: name,
		ContentType: contentType, Size: written, CreatedAt: time.Now().UTC(),
	}
	if err := a.store.update(func(state *persistedState) error {
		state.Media[id] = asset
		return nil
	}); err != nil {
		_ = os.Remove(path)
		writeError(w, http.StatusInternalServerError, "Could not index the uploaded media.")
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{
		"id": asset.ID, "name": asset.Name, "contentType": asset.ContentType,
		"size": asset.Size, "url": "/media/" + asset.ID,
	})
}

func (a *application) serveMedia(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		methodNotAllowed(w)
		return
	}
	id := strings.TrimPrefix(r.URL.Path, "/media/")
	var asset mediaAsset
	var found bool
	a.store.read(func(state persistedState) { asset, found = state.Media[id] })
	if !found {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", asset.ContentType)
	http.ServeFile(w, r, filepath.Join(a.dataDir, "uploads", asset.FileName))
}

func (a *application) mediaAction(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodDelete {
		methodNotAllowed(w)
		return
	}
	id := strings.TrimPrefix(r.URL.Path, "/api/media/")
	if id == "" || strings.Contains(id, "/") {
		http.NotFound(w, r)
		return
	}
	var asset mediaAsset
	err := a.store.update(func(state *persistedState) error {
		found, ok := state.Media[id]
		if !ok {
			return os.ErrNotExist
		}
		for _, item := range state.Posts {
			if item.MediaID == id {
				return errors.New("media is attached to a saved post")
			}
		}
		asset = found
		delete(state.Media, id)
		return nil
	})
	if errors.Is(err, os.ErrNotExist) {
		http.NotFound(w, r)
		return
	}
	if err != nil {
		if err.Error() == "media is attached to a saved post" {
			writeError(w, http.StatusConflict, "This media is attached to a saved post. Remove the post before deleting its media.")
			return
		}
		writeError(w, http.StatusInternalServerError, "Could not delete the media asset.")
		return
	}
	if err := os.Remove(filepath.Join(a.dataDir, "uploads", asset.FileName)); err != nil && !errors.Is(err, os.ErrNotExist) {
		writeError(w, http.StatusInternalServerError, "The media record was removed, but its file could not be deleted.")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (a *application) settings(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		a.store.read(func(state persistedState) { writeJSON(w, http.StatusOK, state.Settings) })
	case http.MethodPut:
		r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
		var values creatorSettings
		if err := json.NewDecoder(r.Body).Decode(&values); err != nil {
			writeError(w, http.StatusBadRequest, "Provide valid settings.")
			return
		}
		if err := a.store.update(func(state *persistedState) error {
			if values.DefaultTags != nil {
				state.Settings.DefaultTags = values.DefaultTags
			}
			if values.AutoWaveforms != nil {
				state.Settings.AutoWaveforms = values.AutoWaveforms
			}
			if values.CrossPost != nil {
				state.Settings.CrossPost = values.CrossPost
			}
			return nil
		}); err != nil {
			writeError(w, http.StatusInternalServerError, "Could not save settings.")
			return
		}
		writeJSON(w, http.StatusOK, map[string]string{"status": "saved"})
	default:
		methodNotAllowed(w)
	}
}

func (a *application) serveStatic(w http.ResponseWriter, r *http.Request) {
	if strings.HasPrefix(r.URL.Path, "/api/") || strings.HasPrefix(r.URL.Path, "/oauth/") {
		http.NotFound(w, r)
		return
	}
	if r.URL.Path == "/" {
		http.Redirect(w, r, "/content_upload_publishing_hub/code.html", http.StatusTemporaryRedirect)
		return
	}
	if r.URL.Path == "/app.js" {
		http.ServeFile(w, r, "app.js")
		return
	}
	allowedPages := map[string]string{
		"/analytics_engagement_overview/code.html":   "analytics_engagement_overview/code.html",
		"/channel_connections_settings/code.html":    "channel_connections_settings/code.html",
		"/content_upload_publishing_hub/code.html":   "content_upload_publishing_hub/code.html",
		"/cross_platform_device_preview/code.html":   "cross_platform_device_preview/code.html",
		"/live_content_monitor/code.html":            "live_content_monitor/code.html",
		"/media_library_asset_archive/code.html":     "media_library_asset_archive/code.html",
		"/mobile_upload_monitor_hub/code.html":       "mobile_upload_monitor_hub/code.html",
		"/multi_platform_content_calendar/code.html": "multi_platform_content_calendar/code.html",
	}
	if path, ok := allowedPages[r.URL.Path]; ok {
		http.ServeFile(w, r, path)
		return
	}
	http.NotFound(w, r)
}

func (a *application) providerConfig(provider string) oauthProvider {
	base := envOr("CLIPCRAFT_PUBLIC_URL", "http://localhost:8080")
	p := oauthProvider{RedirectURL: strings.TrimRight(base, "/") + "/oauth/callback/" + provider}
	prefix := "CLIPCRAFT_" + strings.ToUpper(provider) + "_"
	p.ClientID = os.Getenv(prefix + "CLIENT_ID")
	p.ClientSecret = os.Getenv(prefix + "CLIENT_SECRET")
	p.AuthorizeURL = os.Getenv(prefix + "AUTHORIZE_URL")
	p.TokenURL = os.Getenv(prefix + "TOKEN_URL")
	scopes := strings.TrimSpace(os.Getenv(prefix + "SCOPES"))
	if scopes != "" {
		p.Scopes = strings.Fields(scopes)
	}
	if provider == "youtube" {
		if p.AuthorizeURL == "" {
			p.AuthorizeURL = "https://accounts.google.com/o/oauth2/v2/auth"
		}
		if p.TokenURL == "" {
			p.TokenURL = "https://oauth2.googleapis.com/token"
		}
		if scopes == "" {
			p.Scopes = []string{"https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.readonly"}
		}
	}
	for _, field := range []struct{ name, value string }{
		{"CLIENT_ID", p.ClientID}, {"CLIENT_SECRET", p.ClientSecret},
		{"AUTHORIZE_URL", p.AuthorizeURL}, {"TOKEN_URL", p.TokenURL},
	} {
		if field.value == "" {
			p.Missing = append(p.Missing, prefix+field.name)
		}
	}
	if len(p.Scopes) == 0 {
		p.Missing = append(p.Missing, prefix+"SCOPES")
	}
	if _, err := a.encryptionKey(); err != nil {
		p.Missing = append(p.Missing, "CLIPCRAFT_TOKEN_ENCRYPTION_KEY")
	}
	return p
}

func (a *application) encryptionKey() ([]byte, error) {
	raw := strings.TrimSpace(os.Getenv("CLIPCRAFT_TOKEN_ENCRYPTION_KEY"))
	key, err := base64.RawStdEncoding.DecodeString(raw)
	if err != nil {
		key, err = base64.StdEncoding.DecodeString(raw)
	}
	if err != nil || len(key) != 32 {
		return nil, errors.New("Set CLIPCRAFT_TOKEN_ENCRYPTION_KEY to a base64-encoded 32-byte key before connecting channels.")
	}
	return key, nil
}

func (a *application) sealToken(token map[string]json.RawMessage) (string, error) {
	key, err := a.encryptionKey()
	if err != nil {
		return "", err
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}
	nonce := make([]byte, gcm.NonceSize())
	if _, err := rand.Read(nonce); err != nil {
		return "", err
	}
	plain, err := json.Marshal(token)
	if err != nil {
		return "", err
	}
	sealed := gcm.Seal(nonce, nonce, plain, nil)
	return base64.RawStdEncoding.EncodeToString(sealed), nil
}

func providerFor(channel string) string {
	if channel == "instagram" || channel == "facebook" {
		return "meta"
	}
	return channel
}

func validPlatform(name string) bool {
	switch strings.ToLower(name) {
	case "instagram", "facebook", "youtube", "snapchat":
		return true
	default:
		return false
	}
}

func randomID() (string, error) {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

func envOr(key, fallback string) string {
	if value := strings.TrimSpace(os.Getenv(key)); value != "" {
		return value
	}
	return fallback
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(value); err != nil {
		log.Printf("write JSON response: %v", err)
	}
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}

func methodNotAllowed(w http.ResponseWriter) {
	w.Header().Set("Allow", "GET, POST, PUT, DELETE, HEAD")
	writeError(w, http.StatusMethodNotAllowed, "Method not allowed.")
}
