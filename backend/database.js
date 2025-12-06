const mysql = require('mysql2/promise');
require('dotenv').config();

// Create connection pool
const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'todoapp',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Test database connection
const testConnection = async () => {
    try {
        const connection = await pool.getConnection();
        console.log('Connected to MySQL database');
        connection.release();
        return true;
    } catch (error) {
        console.error('Database connection failed:', error.message);
        return false;
    }
};

// Initialize database with schema
const initDatabase = async () => {
    try {
        const connection = await mysql.createConnection({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || ''
        });

        // Create database if it doesn't exist
        await connection.query(`CREATE DATABASE IF NOT EXISTS ${process.env.DB_NAME || 'todoapp'}`);
        console.log('Database created or already exists');
        
        // Use the database
        await connection.query(`USE ${process.env.DB_NAME || 'todoapp'}`);
        
        // Create tasks table
        await connection.query(`
            CREATE TABLE IF NOT EXISTS tasks (
                id INT PRIMARY KEY AUTO_INCREMENT,
                title VARCHAR(255) NOT NULL,
                description TEXT,
                completed BOOLEAN DEFAULT FALSE,
                priority ENUM('low', 'medium', 'high') DEFAULT 'medium',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                due_date DATE,
                INDEX idx_completed (completed),
                INDEX idx_priority (priority),
                INDEX idx_due_date (due_date)
            )
        `);
        
        console.log('Tasks table created or already exists');
        
        // Insert sample data if table is empty
        const [rows] = await connection.query('SELECT COUNT(*) as count FROM tasks');
        if (rows[0].count === 0) {
            await connection.query(`
                INSERT INTO tasks (title, description, completed, priority, due_date) VALUES
                ('Complete project proposal', 'Finish the project proposal for the new client', FALSE, 'high', DATE_ADD(CURRENT_DATE, INTERVAL 3 DAY)),
                ('Buy groceries', 'Milk, eggs, bread, fruits', FALSE, 'medium', DATE_ADD(CURRENT_DATE, INTERVAL 1 DAY)),
                ('Schedule team meeting', 'Plan weekly team meeting agenda', TRUE, 'medium', CURRENT_DATE),
                ('Read React documentation', 'Study new React hooks and features', FALSE, 'low', DATE_ADD(CURRENT_DATE, INTERVAL 7 DAY)),
                ('Fix bug in login module', 'Resolve the authentication issue reported by users', FALSE, 'high', DATE_ADD(CURRENT_DATE, INTERVAL 2 DAY))
            `);
            console.log('Sample data inserted');
        }
        
        await connection.end();
        console.log('Database initialization complete');
    } catch (error) {
        console.error('Database initialization failed:', error.message);
    }
};

module.exports = { pool, testConnection, initDatabase };