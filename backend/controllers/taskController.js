const Task = require('../models/Task');
const asyncHandler = require('express-async-handler');

// @desc    Get all tasks
// @route   GET /api/tasks
// @access  Public
const getTasks = asyncHandler(async (req, res) => {
    const { 
        page = 1, 
        limit = 20, 
        sort = '-createdAt', 
        completed, 
        priority,
        category,
        search,
        overdue
    } = req.query;
    
    // Build query
    let query = {};
    
    if (completed !== undefined) {
        query.completed = completed === 'true';
    }
    
    if (priority) {
        query.priority = priority;
    }
    
    if (category) {
        query.category = category;
    }
    
    if (search) {
        query.$or = [
            { title: { $regex: search, $options: 'i' } },
            { description: { $regex: search, $options: 'i' } }
        ];
    }
    
    if (overdue === 'true') {
        query.dueDate = { $lt: new Date() };
        query.completed = false;
    }
    
    // Execute query with pagination
    const tasks = await Task.find(query)
        .sort(sort)
        .limit(parseInt(limit))
        .skip((parseInt(page) - 1) * parseInt(limit));
    
    // Get total count for pagination
    const total = await Task.countDocuments(query);
    
    res.json({
        success: true,
        count: tasks.length,
        total,
        totalPages: Math.ceil(total / limit),
        currentPage: parseInt(page),
        data: tasks
    });
});

// @desc    Get single task
// @route   GET /api/tasks/:id
// @access  Public
const getTask = asyncHandler(async (req, res) => {
    const task = await Task.findById(req.params.id);
    
    if (!task) {
        res.status(404);
        throw new Error('Task not found');
    }
    
    res.json({
        success: true,
        data: task
    });
});

// @desc    Create task
// @route   POST /api/tasks
// @access  Public
const createTask = asyncHandler(async (req, res) => {
    const task = await Task.create(req.body);
    
    res.status(201).json({
        success: true,
        data: task
    });
});

// @desc    Update task
// @route   PUT /api/tasks/:id
// @access  Public
const updateTask = asyncHandler(async (req, res) => {
    let task = await Task.findById(req.params.id);
    
    if (!task) {
        res.status(404);
        throw new Error('Task not found');
    }
    
    task = await Task.findByIdAndUpdate(
        req.params.id,
        req.body,
        {
            new: true,
            runValidators: true
        }
    );
    
    res.json({
        success: true,
        data: task
    });
});

// @desc    Delete task
// @route   DELETE /api/tasks/:id
// @access  Public
const deleteTask = asyncHandler(async (req, res) => {
    const task = await Task.findById(req.params.id);
    
    if (!task) {
        res.status(404);
        throw new Error('Task not found');
    }
    
    await task.deleteOne();
    
    res.json({
        success: true,
        data: {}
    });
});

// @desc    Toggle task completion
// @route   PATCH /api/tasks/:id/toggle
// @access  Public
const toggleTask = asyncHandler(async (req, res) => {
    const task = await Task.findById(req.params.id);
    
    if (!task) {
        res.status(404);
        throw new Error('Task not found');
    }
    
    task.completed = !task.completed;
    await task.save();
    
    res.json({
        success: true,
        data: task
    });
});

// @desc    Get task statistics
// @route   GET /api/tasks/stats
// @access  Public
const getStats = asyncHandler(async (req, res) => {
    const stats = await Task.aggregate([
        {
            $facet: {
                total: [{ $count: 'count' }],
                completed: [
                    { $match: { completed: true } },
                    { $count: 'count' }
                ],
                pending: [
                    { $match: { completed: false } },
                    { $count: 'count' }
                ],
                byPriority: [
                    { $match: { completed: false } },
                    {
                        $group: {
                            _id: '$priority',
                            count: { $sum: 1 }
                        }
                    }
                ],
                byCategory: [
                    {
                        $group: {
                            _id: '$category',
                            count: { $sum: 1 }
                        }
                    }
                ],
                overdue: [
                    { 
                        $match: { 
                            completed: false,
                            dueDate: { $lt: new Date() }
                        } 
                    },
                    { $count: 'count' }
                ],
                recent: [
                    { $sort: { createdAt: -1 } },
                    { $limit: 5 },
                    {
                        $project: {
                            _id: 1,
                            title: 1,
                            priority: 1,
                            completed: 1,
                            dueDate: 1
                        }
                    }
                ]
            }
        }
    ]);
    
    res.json({
        success: true,
        data: stats[0]
    });
});

// @desc    Bulk operations
// @route   POST /api/tasks/bulk
// @access  Public
const bulkOperations = asyncHandler(async (req, res) => {
    const { operation, ids, data } = req.body;
    
    if (!operation || !ids || !Array.isArray(ids)) {
        res.status(400);
        throw new Error('Invalid bulk operation request');
    }
    
    let result;
    
    switch (operation) {
        case 'complete':
            result = await Task.updateMany(
                { _id: { $in: ids } },
                { $set: { completed: true } }
            );
            break;
            
        case 'delete':
            result = await Task.deleteMany({ _id: { $in: ids } });
            break;
            
        case 'update':
            if (!data) {
                res.status(400);
                throw new Error('Data required for update operation');
            }
            result = await Task.updateMany(
                { _id: { $in: ids } },
                { $set: data }
            );
            break;
            
        default:
            res.status(400);
            throw new Error('Invalid operation');
    }
    
    res.json({
        success: true,
        message: `Successfully performed ${operation} on ${result.modifiedCount || result.deletedCount} tasks`,
        data: result
    });
});

module.exports = {
    getTasks,
    getTask,
    createTask,
    updateTask,
    deleteTask,
    toggleTask,
    getStats,
    bulkOperations
};