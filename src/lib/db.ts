import initSqlJs from 'sql.js';
import fs from 'fs';
import path from 'path';

let database: any = null;

// Initialize SQLite database using sql.js
async function initializeDb() {
  if (database) return database;

  const SQL = await initSqlJs();
  const dbPath = path.join(process.cwd(), 'iracing.db');

  let data;
  try {
    // Try to load existing database
    data = fs.readFileSync(dbPath);
  } catch {
    // Create new database if file doesn't exist
    data = null;
  }

  database = new SQL.Database(data);

  // Create tables
  initializeTables();

  return database;
}

function initializeTables() {
  if (!database) return;

  // Racing sessions table
  database.exec(`
    CREATE TABLE IF NOT EXISTS racing_sessions (
      id TEXT PRIMARY KEY,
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
      metadata TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Lap data table
  database.exec(`
    CREATE TABLE IF NOT EXISTS lap_data (
      id TEXT PRIMARY KEY,
      sessionId TEXT NOT NULL,
      lapNumber INTEGER NOT NULL,
      lapTime REAL NOT NULL,
      maxSpeed REAL NOT NULL,
      avgSpeed REAL NOT NULL,
      telemetryData TEXT NOT NULL,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (sessionId) REFERENCES racing_sessions (id) ON DELETE CASCADE
    )
  `);

  console.log('Database initialized successfully');
}

// Save database to file
export async function saveDatabase() {
  if (!database) return;

  const data = database.export();
  const dbPath = path.join(process.cwd(), 'iracing.db');
  fs.writeFileSync(dbPath, data);
}

// Get database instance
export async function getDatabase() {
  if (!database) {
    await initializeDb();
  }
  return database;
}

// Helper functions for racing sessions
export const racingSessionQueries = {
  async create(sessionData: any) {
    const db = await getDatabase();
    const stmt = db.prepare(`
      INSERT INTO racing_sessions (
        id, filename, sessionName, trackName, carName, 
        sessionDate, totalLaps, bestLapTime, avgLapTime, maxSpeed, 
        fileData, metadata
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run([
      sessionData.id,
      sessionData.filename,
      sessionData.sessionName,
      sessionData.trackName,
      sessionData.carName,
      sessionData.sessionDate,
      sessionData.totalLaps,
      sessionData.bestLapTime,
      sessionData.avgLapTime,
      sessionData.maxSpeed,
      sessionData.fileData,
      sessionData.metadata
    ]);
    await saveDatabase();
  },

  async getAll() {
    const db = await getDatabase();
    const stmt = db.prepare(`
      SELECT * FROM racing_sessions 
      ORDER BY sessionDate DESC, createdAt DESC
      LIMIT 50
    `);
    return stmt.getAsObject();
  },

  async getById(id: string) {
    const db = await getDatabase();
    const stmt = db.prepare(`
      SELECT * FROM racing_sessions 
      WHERE id = ?
    `);
    stmt.bind([id]);
    return stmt.step() ? stmt.getAsObject() : null;
  },

  async delete(id: string) {
    const db = await getDatabase();
    const stmt = db.prepare(`
      DELETE FROM racing_sessions 
      WHERE id = ?
    `);
    stmt.run([id]);
    await saveDatabase();
  },

  async getUserStats() {
    const db = await getDatabase();
    const stmt = db.prepare(`
      SELECT 
        COUNT(*) as totalSessions,
        SUM(totalLaps) as totalLaps,
        MIN(bestLapTime) as bestOverallLap,
        AVG(avgLapTime) as avgLapTime,
        MAX(maxSpeed) as topSpeed
      FROM racing_sessions
    `);
    stmt.step();
    return stmt.getAsObject();
  }
};

export const lapDataQueries = {
  async create(lapData: any) {
    const db = await getDatabase();
    const stmt = db.prepare(`
      INSERT INTO lap_data (id, sessionId, lapNumber, lapTime, maxSpeed, avgSpeed, telemetryData)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run([
      lapData.id,
      lapData.sessionId,
      lapData.lapNumber,
      lapData.lapTime,
      lapData.maxSpeed,
      lapData.avgSpeed,
      lapData.telemetryData
    ]);
    await saveDatabase();
  },

  async getBySessionId(sessionId: string) {
    const db = await getDatabase();
    const stmt = db.prepare(`
      SELECT * FROM lap_data 
      WHERE sessionId = ? 
      ORDER BY lapNumber ASC
    `);
    stmt.bind([sessionId]);
    const results = [];
    while (stmt.step()) {
      results.push(stmt.getAsObject());
    }
    return results;
  },

  async deleteBySessionId(sessionId: string) {
    const db = await getDatabase();
    const stmt = db.prepare(`
      DELETE FROM lap_data 
      WHERE sessionId = ?
    `);
    stmt.run([sessionId]);
    await saveDatabase();
  }
};

// Initialize database on import
initializeDb(); 