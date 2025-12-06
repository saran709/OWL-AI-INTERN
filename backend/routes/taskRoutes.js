const express = require('express');
const router = express.Router();
const {
    getTasks,
    getTask,
    createTask,
    updateTask,
    deleteTask,
    toggleTask,
    getStats,
    bulkOperations
} = require('../controllers/taskController');

// Task routes
router.route('/')
    .get(getTasks)
    .post(createTask);

router.route('/bulk')
    .post(bulkOperations);

router.route('/stats')
    .get(getStats);

router.route('/:id')
    .get(getTask)
    .put(updateTask)
    .delete(deleteTask);

router.route('/:id/toggle')
    .patch(toggleTask);

module.exports = router;