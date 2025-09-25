require('dotenv').config();
const { google } = require("googleapis");
const express = require("express");
const opn = require("open");
const fs = require("fs");
const path = require("path");
const cron = require("node-cron");

const app = express();
const port = process.env.PORT || 8080;

// Validate required environment variables
if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
  console.error('Error: Missing required environment variables!');
  console.error('Please create a .env file with your Google OAuth credentials.');
  console.error('See env.template for reference.');
  process.exit(1);
}

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.OAUTH_REDIRECT_URI || "http://localhost:8080/oauth2callback"
);

const scopes = ["https://www.googleapis.com/auth/youtube.readonly"];

// Store auth tokens globally for scheduled updates
let globalTokens = null;

// Function to convert videos array to CSV format
function generateCSV(videos) {
  const headers = "Title,Video ID,URL,Date Added\n";
  const csvContent = videos.map(video => {
    // Escape commas and quotes in title
    const escapedTitle = `"${video.title.replace(/"/g, '""')}"`;
    return `${escapedTitle},${video.videoId},${video.url},${video.dateAdded || ''}`;
  }).join('\n');
  
  return headers + csvContent;
}

// Function to read existing CSV and get latest video IDs
function getExistingVideoIds() {
  const playlistName = process.env.PLAYLIST_NAME || process.env.CSV_PREFIX || 'playlist';
  const csvFiles = fs.readdirSync(__dirname).filter(file => file.startsWith(`${playlistName}-`) && file.endsWith('.csv'));
  if (csvFiles.length === 0) return new Set();
  
  // Get the most recent CSV file
  const latestFile = csvFiles.sort().pop();
  const content = fs.readFileSync(path.join(__dirname, latestFile), 'utf8');
  const lines = content.split('\n').slice(1); // Skip header
  
  const videoIds = new Set();
  lines.forEach(line => {
    if (line.trim()) {
      const parts = line.split(',');
      if (parts.length >= 2) {
        videoIds.add(parts[1]); // Video ID is the second column
      }
    }
  });
  
  return videoIds;
}

// Function to append new videos to existing CSV
function appendToCSV(newVideos) {
  const playlistName = process.env.PLAYLIST_NAME || process.env.CSV_PREFIX || 'playlist';
  const csvFiles = fs.readdirSync(__dirname).filter(file => file.startsWith(`${playlistName}-`) && file.endsWith('.csv'));
  
  if (csvFiles.length === 0) {
    // No existing CSV, create a new one
    const csvContent = generateCSV(newVideos);
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
    const playlistName = process.env.PLAYLIST_NAME || process.env.CSV_PREFIX || 'playlist';
    const filename = `${playlistName}-${timestamp}.csv`;
    fs.writeFileSync(path.join(__dirname, filename), csvContent, 'utf8');
    return filename;
  }
  
  // Append to the most recent CSV file
  const latestFile = csvFiles.sort().pop();
  const filepath = path.join(__dirname, latestFile);
  
  const csvContent = newVideos.map(video => {
    const escapedTitle = `"${video.title.replace(/"/g, '""')}"`;
    return `${escapedTitle},${video.videoId},${video.url},${video.dateAdded || ''}`;
  }).join('\n');
  
  fs.appendFileSync(filepath, '\n' + csvContent, 'utf8');
  return latestFile;
}

// Function to fetch playlist videos (reusable)
async function fetchPlaylistVideos(auth, playlistId = "LL") {
  const youtube = google.youtube({ version: "v3", auth });
  let nextPageToken = null;
  let allVideos = [];

  do {
    const response = await youtube.playlistItems.list({
      part: "snippet,contentDetails",
      maxResults: 50,
      playlistId: playlistId,
      pageToken: nextPageToken,
    });

    response.data.items.forEach(item => {
      allVideos.push({
        title: item.snippet.title,
        videoId: item.contentDetails.videoId,
        url: `https://youtube.com/watch?v=${item.contentDetails.videoId}`,
        dateAdded: item.snippet.publishedAt ? new Date(item.snippet.publishedAt).toISOString().split('T')[0] : ''
      });
    });

    nextPageToken = response.data.nextPageToken;
  } while (nextPageToken);

  return allVideos;
}

// Step 1: Redirect to Google OAuth
app.get("/", (req, res) => {
  const url = oauth2Client.generateAuthUrl({
    access_type: "offline",
    scope: scopes,
  });
  res.redirect(url);
});

// Step 2: Handle callback
app.get("/oauth2callback", async (req, res) => {
  const { code } = req.query;
  const { tokens } = await oauth2Client.getToken(code);
  oauth2Client.setCredentials(tokens);
  
  // Store tokens globally for scheduled updates
  globalTokens = tokens;
  
  // Save tokens to file for GitHub Actions
  fs.writeFileSync('tokens.json', JSON.stringify(tokens, null, 2));
  console.log('Tokens saved to tokens.json');

  const playlistId = process.env.PLAYLIST_ID || "LL";
  const allVideos = await fetchPlaylistVideos(oauth2Client, playlistId);
  
  // Log all videos to console
  allVideos.forEach(video => {
    console.log(`${video.title} - ${video.url}`);
  });

  // Generate CSV content
  const csvContent = generateCSV(allVideos);
  
  // Create filename with timestamp
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
  const playlistName = process.env.PLAYLIST_NAME || process.env.CSV_PREFIX || 'playlist';
  const filename = `${playlistName}-${timestamp}.csv`;
  const filepath = path.join(__dirname, filename);
  
  // Write CSV file
  fs.writeFileSync(filepath, csvContent, 'utf8');
  
  console.log(`\nCSV file saved as: ${filename}`);
  console.log(`Total videos exported: ${allVideos.length}`);
  
  res.json({
    message: `Successfully exported ${allVideos.length} liked videos to CSV!`,
    totalVideos: allVideos.length,
    filename: filename,
    filepath: filepath,
    videos: allVideos
  });
});

// Step 3: Manual update endpoint - check for new videos and append to CSV
app.get("/update", async (req, res) => {
  if (!globalTokens) {
    return res.status(400).json({ error: "Please authenticate first by visiting http://localhost:8080" });
  }

  try {
    oauth2Client.setCredentials(globalTokens);
    const playlistId = process.env.PLAYLIST_ID || "LL";
    const allVideos = await fetchPlaylistVideos(oauth2Client, playlistId);
    
    // Get existing video IDs from CSV
    const existingVideoIds = getExistingVideoIds();
    
    // Filter out videos that are already in CSV
    const newVideos = allVideos.filter(video => !existingVideoIds.has(video.videoId));
    
    if (newVideos.length === 0) {
      return res.json({
        message: "No new liked videos found!",
        totalVideos: allVideos.length,
        newVideos: 0
      });
    }
    
    // Append new videos to CSV
    const filename = appendToCSV(newVideos);
    
    console.log(`\nAdded ${newVideos.length} new videos to CSV: ${filename}`);
    newVideos.forEach(video => {
      console.log(`+ ${video.title} - ${video.url}`);
    });
    
    res.json({
      message: `Added ${newVideos.length} new liked videos to CSV!`,
      totalVideos: allVideos.length,
      newVideos: newVideos.length,
      filename: filename,
      newVideosList: newVideos
    });
    
  } catch (error) {
    console.error("Error updating CSV:", error);
    res.status(500).json({ error: "Failed to update CSV", details: error.message });
  }
});

// Step 4: Scheduled task - check for new videos every hour
cron.schedule('0 * * * *', async () => {
  if (!globalTokens) {
    console.log("Scheduled update skipped: No authentication tokens available");
    return;
  }

  try {
    console.log("Running scheduled update...");
    oauth2Client.setCredentials(globalTokens);
    const playlistId = process.env.PLAYLIST_ID || "LL";
    const allVideos = await fetchPlaylistVideos(oauth2Client, playlistId);
    
    const existingVideoIds = getExistingVideoIds();
    const newVideos = allVideos.filter(video => !existingVideoIds.has(video.videoId));
    
    if (newVideos.length > 0) {
      const filename = appendToCSV(newVideos);
      console.log(`Scheduled update: Added ${newVideos.length} new videos to ${filename}`);
    } else {
      console.log("Scheduled update: No new videos found");
    }
    
  } catch (error) {
    console.error("Scheduled update failed:", error);
  }
});

// Step 5: Status endpoint - check current state
app.get("/status", (req, res) => {
  const playlistName = process.env.PLAYLIST_NAME || process.env.CSV_PREFIX || 'playlist';
  const csvFiles = fs.readdirSync(__dirname).filter(file => file.startsWith(`${playlistName}-`) && file.endsWith('.csv'));
  const latestFile = csvFiles.length > 0 ? csvFiles.sort().pop() : null;
  
  res.json({
    authenticated: !!globalTokens,
    csvFiles: csvFiles.length,
    latestFile: latestFile,
    scheduledUpdates: "Every hour (0 * * * *)",
    manualUpdateUrl: "http://localhost:8080/update"
  });
});

app.listen(port, () => {
  console.log(`App running at http://localhost:${port}`);
  console.log(`Manual update: http://localhost:8080/update`);
  console.log(`Status check: http://localhost:8080/status`);
  console.log(`Scheduled updates: Every hour`);
});
