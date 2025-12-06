-- Create database if it doesn't exist
CREATE DATABASE IF NOT EXISTS todoapp;
USE todoapp;

-- Create tasks table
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
);

-- Insert sample data
INSERT INTO tasks (title, description, completed, priority, due_date) VALUES
('Complete project proposal', 'Finish the project proposal for the new client', FALSE, 'high', DATE_ADD(CURRENT_DATE, INTERVAL 3 DAY)),
('Buy groceries', 'Milk, eggs, bread, fruits', FALSE, 'medium', DATE_ADD(CURRENT_DATE, INTERVAL 1 DAY)),
('Schedule team meeting', 'Plan weekly team meeting agenda', TRUE, 'medium', CURRENT_DATE),
('Read React documentation', 'Study new React hooks and features', FALSE, 'low', DATE_ADD(CURRENT_DATE, INTERVAL 7 DAY)),
('Fix bug in login module', 'Resolve the authentication issue reported by users', FALSE, 'high', DATE_ADD(CURRENT_DATE, INTERVAL 2 DAY));