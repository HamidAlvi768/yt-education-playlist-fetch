require('dotenv').config();
const { google } = require("googleapis");
const fs = require("fs");
const path = require("path");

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
  const prefix = process.env.CSV_PREFIX || 'liked-videos';
  const csvFiles = fs.readdirSync(__dirname).filter(file => file.startsWith(`${prefix}-`) && file.endsWith('.csv'));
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
  const prefix = process.env.CSV_PREFIX || 'liked-videos';
  const csvFiles = fs.readdirSync(__dirname).filter(file => file.startsWith(`${prefix}-`) && file.endsWith('.csv'));
  
  if (csvFiles.length === 0) {
    // No existing CSV, create a new one
    const csvContent = generateCSV(newVideos);
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
    const filename = `${prefix}-${timestamp}.csv`;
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

// Main execution
async function main() {
  try {
    // Validate required environment variables
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
      console.error('Error: Missing required environment variables!');
      console.error('Please create a .env file with your Google OAuth credentials.');
      process.exit(1);
    }

    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.OAUTH_REDIRECT_URI || "http://localhost:8080/oauth2callback"
    );

    // Check if we have stored tokens
    if (!fs.existsSync('tokens.json')) {
      console.error('Error: No tokens.json file found!');
      console.error('Please run the OAuth flow first:');
      console.error('1. Run: node index.js');
      console.error('2. Complete OAuth in browser');
      console.error('3. Save tokens.json file');
      process.exit(1);
    }

    // Load stored tokens
    const tokens = JSON.parse(fs.readFileSync('tokens.json', 'utf8'));
    oauth2Client.setCredentials(tokens);

    const playlistId = process.env.PLAYLIST_ID || "LL";
    const playlistName = process.env.PLAYLIST_NAME || 'playlist';
    console.log(`Fetching videos from ${playlistName} playlist (${playlistId})...`);
    const allVideos = await fetchPlaylistVideos(oauth2Client, playlistId);
    
    // Get existing video IDs from CSV
    const existingVideoIds = getExistingVideoIds();
    
    // Filter out videos that are already in CSV
    const newVideos = allVideos.filter(video => !existingVideoIds.has(video.videoId));
    
    if (newVideos.length === 0) {
      console.log('No new liked videos found!');
      console.log(`Total videos in playlist: ${allVideos.length}`);
      return;
    }
    
    // Append new videos to CSV
    const filename = appendToCSV(newVideos);
    
    console.log(`\nAdded ${newVideos.length} new videos to CSV: ${filename}`);
    console.log(`Total videos in playlist: ${allVideos.length}`);
    
    newVideos.forEach(video => {
      console.log(`+ ${video.title} - ${video.url}`);
    });
    
  } catch (error) {
    console.error('Error fetching videos:', error.message);
    
    // If it's an authentication error, provide helpful message
    if (error.message.includes('invalid_grant') || error.message.includes('unauthorized')) {
      console.error('\nAuthentication failed. Your tokens may have expired.');
      console.error('Please run the OAuth flow again:');
      console.error('1. Run: node index.js');
      console.error('2. Complete OAuth in browser');
      console.error('3. Update tokens.json file');
    }
    
    process.exit(1);
  }
}

// Run the main function
main();
