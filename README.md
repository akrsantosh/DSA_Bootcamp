# ClipCraft Studio

ClipCraft is a Go-served creator studio built from the supplied HTML designs. The screens are available from the Upload page's **Studio pages** menu. Uploads, drafts, saved settings, and scheduled items are stored locally by the Go server.

## Run locally

Install Go 1.22 or newer, then run these commands from this folder:

```powershell
go run .
```

Open [http://localhost:8080](http://localhost:8080). The server binds to `127.0.0.1` by default. Local data is written to `data\state.json` and `data\uploads\`.

The designs use Tailwind CSS and Google Fonts from their CDNs, so those visual assets need an internet connection.

## Configure OAuth connections

Create platform developer apps and register the exact callback URLs below. App approval, account type, scopes, and publishing permissions are controlled by each platform; use the currently approved values from each developer console.

| Provider | Callback |
| --- | --- |
| Meta (Instagram and Facebook) | `http://localhost:8080/oauth/callback/meta` |
| YouTube / Google | `http://localhost:8080/oauth/callback/youtube` |
| Snapchat | `http://localhost:8080/oauth/callback/snapchat` |

Set environment variables in the same PowerShell window that runs `go run .`. Keep client secrets out of source control and do not send them in chat.

Generate a 32-byte encryption key locally:

```powershell
$bytes = New-Object byte[] 32
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$env:CLIPCRAFT_TOKEN_ENCRYPTION_KEY = [Convert]::ToBase64String($bytes)
```

Set `CLIPCRAFT_PUBLIC_URL` if the callback host differs from `http://localhost:8080`.

### Meta

Instagram and Facebook share one Meta OAuth app and token connection:

```powershell
$env:CLIPCRAFT_META_CLIENT_ID = "your-app-id"
$env:CLIPCRAFT_META_CLIENT_SECRET = "your-app-secret"
$env:CLIPCRAFT_META_AUTHORIZE_URL = "https://www.facebook.com/{api-version}/dialog/oauth"
$env:CLIPCRAFT_META_TOKEN_URL = "https://graph.facebook.com/{api-version}/oauth/access_token"
$env:CLIPCRAFT_META_SCOPES = "comma-separated-approved-scopes"
```

Replace `{api-version}` and the scope list with values supported by the app and its approved products.

### YouTube

```powershell
$env:CLIPCRAFT_YOUTUBE_CLIENT_ID = "your-client-id"
$env:CLIPCRAFT_YOUTUBE_CLIENT_SECRET = "your-client-secret"
```

The server uses Google's OAuth authorization and token endpoints. Its default scopes request YouTube upload and read access; ensure the YouTube Data API is enabled and the OAuth consent screen is configured.

### Snapchat

```powershell
$env:CLIPCRAFT_SNAPCHAT_CLIENT_ID = "your-client-id"
$env:CLIPCRAFT_SNAPCHAT_CLIENT_SECRET = "your-client-secret"
$env:CLIPCRAFT_SNAPCHAT_AUTHORIZE_URL = "the-current-authorize-endpoint-from-your-app"
$env:CLIPCRAFT_SNAPCHAT_TOKEN_URL = "the-current-token-endpoint-from-your-app"
$env:CLIPCRAFT_SNAPCHAT_SCOPES = "space-separated-approved-scopes"
```

Snapchat API products and publishing access may require separate approval. Use endpoints and scopes assigned to the specific product enabled for your app.

## Current integration boundary

- OAuth start/callback flows validate one-time state and encrypt returned token responses with AES-GCM before saving them locally.
- A dedicated **Connections** tab provides connect/disconnect controls and live status for Instagram, Facebook, YouTube, and Snapchat. Instagram and Facebook share the Meta OAuth app configuration; the page identifies any server credentials still needed.
- Media uploads are limited to 100 MB and image, video, and audio formats. Drafts and scheduled items persist in the local workspace.
- The Monitor shows saved drafts and scheduled posts, the Library manages files uploaded to this workspace, and Analytics reports local uploads/drafts only. Existing social reach and engagement figures in the design source are sample artwork, not connected account data.
- **Live social publishing is intentionally disabled.** OAuth alone does not grant publishing access, and each platform has distinct media, account, permission, and review requirements. The API returns an explicit error instead of showing a successful publish that did not happen.
- Scheduled items are stored for review; there is not yet a background scheduler or provider publishing adapter.
- This is a local, single-creator starter. It does not provide application user authentication, multi-tenant isolation, token refresh, or production secret management. Do not bind it to a public interface or deploy it as-is.

Before enabling real publishing or public deployment, add platform-specific publishing adapters, refresh/revocation handling, a durable database and job queue, user authentication/authorization, and production-grade secret storage.
