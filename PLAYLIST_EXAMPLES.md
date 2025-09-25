# YouTube Playlist Fetcher - Configuration Examples

## How to Use Different Playlists

You can now fetch videos from ANY YouTube playlist, not just liked videos! Here's how:

### 1. Find Your Playlist ID

**Method 1: From YouTube URL**
- Go to your playlist on YouTube
- Copy the URL: `https://www.youtube.com/playlist?list=PLxxxxxxxxxxxxxxxxxxxxx`
- The playlist ID is: `PLxxxxxxxxxxxxxxxxxxxxx`

**Method 2: Special Playlist IDs**
- **Liked Videos**: `LL`
- **Watch Later**: `WL`
- **History**: `HL` (if you have history enabled)

### 2. Configure Your Environment

Edit your `.env` file:

```env
# For Liked Videos
PLAYLIST_ID=LL
PLAYLIST_NAME=liked-videos

# For Watch Later
PLAYLIST_ID=WL
PLAYLIST_NAME=watch-later

# For Custom Playlist
PLAYLIST_ID=PLxxxxxxxxxxxxxxxxxxxxx
PLAYLIST_NAME=my-favorite-music

# For Music Playlist
PLAYLIST_ID=PLxxxxxxxxxxxxxxxxxxxxx
PLAYLIST_NAME=favorite-songs
```

### 3. GitHub Actions Configuration

Add these secrets to your GitHub repository:

**Required Secrets:**
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `OAUTH_REDIRECT_URI`

**Optional Secrets (for different playlists):**
- `PLAYLIST_ID` - The playlist ID to fetch
- `PLAYLIST_NAME` - Name for CSV files

### 4. Examples for Different Use Cases

#### Example 1: Music Playlist
```env
PLAYLIST_ID=PLxxxxxxxxxxxxxxxxxxxxx
PLAYLIST_NAME=favorite-music
```
**Result**: `favorite-music-2024-01-15.csv`

#### Example 2: Educational Videos
```env
PLAYLIST_ID=PLxxxxxxxxxxxxxxxxxxxxx
PLAYLIST_NAME=learning-videos
```
**Result**: `learning-videos-2024-01-15.csv`

#### Example 3: Watch Later
```env
PLAYLIST_ID=WL
PLAYLIST_NAME=watch-later
```
**Result**: `watch-later-2024-01-15.csv`

#### Example 4: Multiple Playlists (Separate Repositories)
Create separate repositories for different playlists:
- `youtube-liked-videos` (PLAYLIST_ID=LL)
- `youtube-music-playlist` (PLAYLIST_ID=PLxxxxxxxxxxxxxxxxxxxxx)
- `youtube-watch-later` (PLAYLIST_ID=WL)

### 5. Running Multiple Playlists

**Option A: Separate Repositories (Recommended)**
- Create different repositories for different playlists
- Each repository runs its own GitHub Action
- Clean separation of data

**Option B: Single Repository with Multiple Workflows**
Create multiple workflow files:
- `.github/workflows/fetch-liked-videos.yml`
- `.github/workflows/fetch-music-playlist.yml`
- `.github/workflows/fetch-watch-later.yml`

### 6. CSV File Naming

The CSV files will be named based on your `PLAYLIST_NAME`:
- `liked-videos-2024-01-15.csv`
- `music-playlist-2024-01-15.csv`
- `watch-later-2024-01-15.csv`

### 7. Getting Playlist IDs

**For Public Playlists:**
1. Go to the playlist on YouTube
2. Copy the URL
3. Extract the playlist ID from the URL

**For Private Playlists:**
1. Make sure you're logged into the correct YouTube account
2. Go to your playlists page
3. Click on the playlist
4. Copy the URL from the address bar

### 8. Testing Your Configuration

1. **Test locally:**
   ```bash
   # Update your .env file
   node index.js
   ```

2. **Test GitHub Actions:**
   - Push your changes
   - Go to Actions tab
   - Click "Run workflow" to test

### 9. Common Playlist IDs

| Playlist Type | ID | Description |
|---------------|----|-----------| 
| Liked Videos | `LL` | Videos you've liked |
| Watch Later | `WL` | Videos saved to watch later |
| History | `HL` | Your watch history |
| Custom | `PL...` | Any custom playlist you created |

### 10. Troubleshooting

**Playlist not found:**
- Check if the playlist ID is correct
- Ensure the playlist is public or you have access
- Verify you're using the right YouTube account

**No videos found:**
- Check if the playlist has videos
- Verify the playlist ID format (should start with PL, LL, WL, etc.)

**Permission denied:**
- Make sure your OAuth tokens are valid
- Re-run the OAuth flow if needed

## Ready to Use!

Now you can fetch videos from any YouTube playlist automatically! 🎉
