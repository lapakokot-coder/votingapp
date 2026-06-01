const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

// Middleware
app.use(express.json());

// Serve static files (HTML, CSS, JS)
app.use(express.static(path.join(__dirname, '.')));

// Path to the movies data file
const moviesFile = path.join(__dirname, 'movies.json');

// Helper function to read movies data
function readMovies() {
  const data = fs.readFileSync(moviesFile, 'utf-8');
  return JSON.parse(data);
}

// Helper function to write movies data
function writeMovies(data) {
  fs.writeFileSync(moviesFile, JSON.stringify(data, null, 2));
}

// Get current movie and its votes
app.get('/api/current-movie', (req, res) => {
  const data = readMovies();
  const activeMovie = data.movies.find(m => m.id === data.activeMovieId);
  
  if (!activeMovie) {
    return res.status(404).json({ error: 'No active movie found' });
  }
  
  res.json({
    id: activeMovie.id,
    title: activeMovie.title,
    rating_sum: activeMovie.rating_sum,
    rating_count: activeMovie.rating_count,
    video_url: activeMovie.video_url || ''
  });
});

// Get all movies
app.get('/api/movies', (req, res) => {
  const data = readMovies();
  res.json({
    activeMovieId: data.activeMovieId,
    movies: data.movies
  });
});

// Vote for the current movie
app.post('/api/vote', (req, res) => {
  const data = readMovies();
  const activeMovie = data.movies.find(m => m.id === data.activeMovieId);
  
  if (!activeMovie) {
    return res.status(404).json({ error: 'No active movie found' });
  }
  
  activeMovie.votes += 1;
  writeMovies(data);
  
  res.json({
    message: `Voted for "${activeMovie.title}"`,
    title: activeMovie.title,
    votes: activeMovie.votes
  });
});

// Rate a specific movie (1-5), optional previousRating to change an existing vote
app.post('/api/rate', (req, res) => {
  const { movieId, rating, previousRating } = req.body;

  if (!movieId || !rating) {
    return res.status(400).json({ error: 'movieId and rating are required' });
  }

  if (rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Rating must be between 1 and 5' });
  }

  const data = readMovies();
  const movie = data.movies.find(m => m.id === movieId);

  if (!movie) {
    return res.status(404).json({ error: 'Movie not found' });
  }

  if (previousRating && previousRating >= 1 && previousRating <= 5) {
    // Changing an existing vote: swap out old rating, keep count the same
    movie.rating_sum = movie.rating_sum - previousRating + rating;
  } else {
    // First vote
    movie.rating_sum += rating;
    movie.rating_count += 1;
  }

  writeMovies(data);

  res.json({
    message: `Rated "${movie.title}" ${rating}/5`,
    movieId: movieId,
    title: movie.title,
    rating_count: movie.rating_count
  });
});

// Admin: Switch active movie (requires movieId in body)
app.post('/api/admin/switch-movie', (req, res) => {
  const { movieId } = req.body;
  
  if (!movieId) {
    return res.status(400).json({ error: 'movieId is required' });
  }
  
  const data = readMovies();
  const movie = data.movies.find(m => m.id === movieId);
  
  if (!movie) {
    return res.status(404).json({ error: 'Movie not found' });
  }
  
  data.activeMovieId = movieId;
  writeMovies(data);
  
  res.json({
    message: `Active movie switched to "${movie.title}"`,
    activeMovieId: movieId,
    title: movie.title,
    votes: movie.votes
  });
});

// Admin: Reset all votes
app.post('/api/admin/reset-votes', (req, res) => {
  const data = readMovies();
  data.movies.forEach(movie => {
    movie.rating_sum = 0;
    movie.rating_count = 0;
  });
  writeMovies(data);
  
  res.json({ message: 'All ratings have been reset' });
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'Server is running' });
});

// Start the server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`
===================================================
  🎬 Voting System Server Running
===================================================

WEB APP:
  Local:  http://localhost:${PORT}
  iPad:   http://localhost:${PORT}

API ENDPOINTS:
  GET  /api/health               - Health check
  GET  /api/current-movie        - Get active movie and votes
  GET  /api/movies               - Get all movies
  POST /api/vote                 - Vote for current movie
  POST /api/admin/switch-movie   - Switch active movie (requires movieId)
  POST /api/admin/reset-votes    - Reset all votes

LOCAL NETWORK ACCESS:
  1. Find your computer's IP: ipconfig (PowerShell)
  2. Access from other devices: http://<YOUR_IP>:${PORT}
  
EXAMPLES:
  Vote:   Invoke-RestMethod -Uri "http://localhost:${PORT}/api/vote" -Method POST
  Movies: Invoke-RestMethod -Uri "http://localhost:${PORT}/api/movies"

===================================================
  `);
});
