import Database from 'better-sqlite3';
import path from 'path';

// Create database instance
const dbPath = path.join(process.cwd(), 'iracing.db');
export const db = new Database(dbPath);

// Enable foreign keys
db.pragma('foreign_keys = ON');

// Create tables
export function initializeDatabase() {
  // Users table
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      emailVerified INTEGER DEFAULT 0,
      name TEXT,
      image TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Sessions table  
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      token TEXT UNIQUE NOT NULL,
      expiresAt DATETIME NOT NULL,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (userId) REFERENCES users (id) ON DELETE CASCADE
    )
  `);

  // Accounts table (for OAuth providers)
  db.exec(`
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      provider TEXT NOT NULL,
      providerAccountId TEXT NOT NULL,
      type TEXT NOT NULL,
      refreshToken TEXT,
      accessToken TEXT,
      expiresAt INTEGER,
      tokenType TEXT,
      scope TEXT,
      idToken TEXT,
      sessionState TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (userId) REFERENCES users (id) ON DELETE CASCADE,
      UNIQUE(provider, providerAccountId)
    )
  `);

  // Racing sessions table
  db.exec(`
    CREATE TABLE IF NOT EXISTS racing_sessions (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      filename TEXT NOT NULL,
      sessionName TEXT,
      trackName TEXT,
      carName TEXT,
      sessionDate DATETIME,
      totalLaps INTEGER DEFAULT 0,
      bestLapTime REAL,
      avgLapTime REAL,
      maxSpeed REAL,
      fileData BLOB NOT NULL,
      metadata TEXT, -- JSON string for additional data
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (userId) REFERENCES users (id) ON DELETE CASCADE
    )
  `);

  // Lap data table
  db.exec(`
    CREATE TABLE IF NOT EXISTS lap_data (
      id TEXT PRIMARY KEY,
      sessionId TEXT NOT NULL,
      lapNumber INTEGER NOT NULL,
      lapTime REAL NOT NULL,
      maxSpeed REAL NOT NULL,
      avgSpeed REAL NOT NULL,
      telemetryData TEXT NOT NULL, -- JSON string of racing line points
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (sessionId) REFERENCES racing_sessions (id) ON DELETE CASCADE
    )
  `);

  console.log('Database initialized successfully');
}

// Helper functions for racing sessions
export const racingSessionQueries = {
  create: db.prepare(`
    INSERT INTO racing_sessions (
      id, userId, filename, sessionName, trackName, carName, 
      sessionDate, totalLaps, bestLapTime, avgLapTime, maxSpeed, 
      fileData, metadata
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `),

  getByUserId: db.prepare(`
    SELECT * FROM racing_sessions 
    WHERE userId = ? 
    ORDER BY sessionDate DESC, createdAt DESC
    LIMIT 50
  `),

  getById: db.prepare(`
    SELECT * FROM racing_sessions 
    WHERE id = ? AND userId = ?
  `),

  delete: db.prepare(`
    DELETE FROM racing_sessions 
    WHERE id = ? AND userId = ?
  `),

  getUserStats: db.prepare(`
    SELECT 
      COUNT(*) as totalSessions,
      SUM(totalLaps) as totalLaps,
      MIN(bestLapTime) as bestOverallLap,
      AVG(avgLapTime) as avgLapTime,
      MAX(maxSpeed) as topSpeed
    FROM racing_sessions 
    WHERE userId = ?
  `)
};

export const lapDataQueries = {
  create: db.prepare(`
    INSERT INTO lap_data (id, sessionId, lapNumber, lapTime, maxSpeed, avgSpeed, telemetryData)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `),

  getBySessionId: db.prepare(`
    SELECT * FROM lap_data 
    WHERE sessionId = ? 
    ORDER BY lapNumber ASC
  `),

  deleteBySessionId: db.prepare(`
    DELETE FROM lap_data 
    WHERE sessionId = ?
  `)
};

// Initialize our custom tables for racing data
initializeDatabase(); 