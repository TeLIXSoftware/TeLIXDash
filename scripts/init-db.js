const Database = require('better-sqlite3');
const path = require('path');

// Connect to the database
const dbPath = path.join(process.cwd(), 'iracing.db');
const db = new Database(dbPath);

console.log('Initializing racing database tables...');

try {
    // Create racing_sessions table
    db.exec(`
        CREATE TABLE IF NOT EXISTS racing_sessions (
            id TEXT PRIMARY KEY,
            userId TEXT NOT NULL,
            filename TEXT NOT NULL,
            sessionName TEXT NOT NULL,
            trackName TEXT NOT NULL,
            carName TEXT NOT NULL,
            sessionDate TEXT NOT NULL,
            totalLaps INTEGER NOT NULL,
            bestLapTime REAL,
            avgLapTime REAL,
            maxSpeed REAL,
            fileData BLOB,
            metadata TEXT,
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (userId) REFERENCES user (id) ON DELETE CASCADE
        )
    `);

    // Create lap_data table
    db.exec(`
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

    console.log('✅ Racing database tables created successfully!');

    // Check if tables exist
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
    console.log('Available tables:', tables.map(t => t.name));

} catch (error) {
    console.error('❌ Error creating tables:', error);
} finally {
    db.close();
    console.log('Database connection closed.');
} 