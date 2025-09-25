# Liked Videos Fetcher

A Node.js application that fetches your YouTube liked videos and exports them to CSV format. Can be run locally or automatically via GitHub Actions.

## Features

- 🔐 **Secure OAuth2 authentication** with Google
- 📊 **CSV export** with video details (title, ID, URL, date added)
- 🔄 **Automatic updates** - only adds new videos to existing CSV
- ⏰ **Scheduled runs** via GitHub Actions
- 🛡️ **Environment-based configuration** for security

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Set Up Environment Variables
```bash
# Copy the template
cp env.template .env

# Edit .env with your credentials
# The template already contains your Google OAuth credentials
```

### 3. Run Locally
```bash
# Start the server
node index.js

# Visit http://localhost:8080 to authenticate
# Complete OAuth flow in browser
# CSV file will be generated automatically
```

### 4. Manual Updates
```bash
# Check for new videos and update CSV
curl http://localhost:8080/update

# Check status
curl http://localhost:8080/status
```

## GitHub Actions Setup

### 1. Repository Secrets
Go to your GitHub repository → Settings → Secrets and variables → Actions, and add:

- `GOOGLE_CLIENT_ID`: Your Google OAuth Client ID
- `GOOGLE_CLIENT_SECRET`: Your Google OAuth Client Secret  
- `OAUTH_REDIRECT_URI`: `http://localhost:8080/oauth2callback`

### 2. Initial Token Setup
Before GitHub Actions can run automatically, you need to generate OAuth tokens:

1. **Run locally first:**
   ```bash
   node index.js
   ```

2. **Complete OAuth flow** in your browser

3. **Commit the tokens.json file:**
   ```bash
   git add tokens.json
   git commit -m "Add OAuth tokens for GitHub Actions"
   git push
   ```

### 3. Automatic Scheduling
The workflow runs:
- **Daily at 6 AM UTC** (automatic)
- **Manually** via GitHub Actions tab → "Run workflow"

### 4. Results
- **CSV files** are uploaded as artifacts
- **Updated CSV** is committed back to repository
- **Logs** show new videos found

## File Structure

```
liked-videos/
├── .github/workflows/
│   └── fetch-videos.yml    # GitHub Actions workflow
├── .env                    # Environment variables (not in git)
├── .env.template          # Template for environment setup
├── .gitignore             # Git ignore rules
├── index.js               # Main server application
├── fetch-videos.js        # Standalone fetcher for GitHub Actions
├── package.json           # Dependencies
└── tokens.json            # OAuth tokens (commit this for GitHub Actions)
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `GOOGLE_CLIENT_ID` | Google OAuth Client ID | Required |
| `GOOGLE_CLIENT_SECRET` | Google OAuth Client Secret | Required |
| `OAUTH_REDIRECT_URI` | OAuth redirect URI | `http://localhost:8080/oauth2callback` |
| `PORT` | Server port | `8080` |
| `CSV_PREFIX` | CSV filename prefix | `liked-videos` |

## API Endpoints

- `GET /` - Start OAuth flow
- `GET /oauth2callback` - OAuth callback (handles authentication)
- `GET /update` - Check for new videos and update CSV
- `GET /status` - Check current status and configuration

## CSV Format

```csv
Title,Video ID,URL,Date Added
"Video Title","dQw4w9WgXcQ","https://youtube.com/watch?v=dQw4w9WgXcQ","2024-01-15"
```

## Troubleshooting

### OAuth Issues
- **Tokens expired**: Re-run OAuth flow locally and update `tokens.json`
- **Invalid credentials**: Check your Google Cloud Console settings
- **Redirect URI mismatch**: Ensure `OAUTH_REDIRECT_URI` matches Google Console

### GitHub Actions Issues
- **No tokens.json**: Complete OAuth flow locally first
- **Authentication failed**: Tokens may have expired, re-authenticate
- **Permission denied**: Check repository secrets are set correctly

### Local Issues
- **Missing .env**: Copy from `env.template` and fill in credentials
- **Port in use**: Change `PORT` in `.env` file
- **CSV not updating**: Check if videos are already in existing CSV

## Security Notes

- ✅ OAuth credentials are stored in environment variables
- ✅ CSV files are ignored by git (contains personal data)
- ✅ Tokens are saved locally for GitHub Actions (commit this file)
- ⚠️ Never commit `.env` file with real credentials
- ⚠️ Tokens expire periodically and need refresh

## License

MIT License - feel free to modify and use as needed!
