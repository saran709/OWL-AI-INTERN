const mongoose = require('mongoose');
const Task = require('./models/Task');
const dotenv = require('dotenv');

dotenv.config();

const sampleTasks = [
    {
        title: "Complete project proposal",
        description: "Finish the project proposal for the new client meeting",
        priority: "high",
        tags: ["work", "urgent"],
        category: "work",
        dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000) // 3 days from now
    },
    {
        title: "Buy groceries",
        description: "Milk, eggs, bread, fruits, vegetables",
        priority: "medium",
        tags: ["personal", "shopping"],
        category: "personal",
        dueDate: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000) // 1 day from now
    },
    {
        title: "Schedule team meeting",
        description: "Plan agenda for weekly team sync",
        priority: "medium",
        tags: ["work", "meeting"],
        category: "work",
        completed: true
    },
    {
        title: "Read React documentation",
        description: "Study new React hooks and features",
        priority: "low",
        tags: ["learning", "programming"],
        category: "learning",
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days from now
    },
    {
        title: "Fix bug in login module",
        description: "Resolve authentication issue reported by users",
        priority: "high",
        tags: ["work", "bug", "urgent"],
        category: "work",
        dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000) // 2 days from now
    },
    {
        title: "Plan weekend trip",
        description: "Book hotels and plan itinerary",
        priority: "medium",
        tags: ["personal", "travel"],
        category: "personal"
    },
    {
        title: "Update portfolio website",
        description: "Add recent projects and update skills",
        priority: "low",
        tags: ["work", "portfolio"],
        category: "work"
    },
    {
        title: "Call dentist for appointment",
        description: "Schedule annual dental checkup",
        priority: "medium",
        tags: ["health", "appointment"],
        category: "health",
        dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000) // 14 days from now
    }
];

const seedDatabase = async () => {
    try {
        // Connect to MongoDB
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/todoapp');
        console.log('✅ Connected to MongoDB');

        // Clear existing tasks
        await Task.deleteMany();
        console.log('🗑️ Cleared existing tasks');

        // Insert sample tasks
        await Task.insertMany(sampleTasks);
        console.log(`🌱 Inserted ${sampleTasks.length} sample tasks`);

        // Get task count
        const taskCount = await Task.countDocuments();
        console.log(`📊 Total tasks in database: ${taskCount}`);

        process.exit(0);
    } catch (error) {
        console.error('❌ Error seeding database:', error);
        process.exit(1);
    }
};

seedDatabase();