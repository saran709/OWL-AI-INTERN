class TodoApp {
    constructor() {
        this.API_BASE_URL = 'http://localhost:5000/api';
        this.currentPage = 1;
        this.pageSize = 10;
        this.totalPages = 1;
        this.selectedTasks = new Set();
        this.editingTaskId = null;
        this.filters = {
            completed: undefined,
            priority: [],
            category: '',
            search: '',
            overdue: false,
            sort: '-createdAt'
        };
        
        this.init();
    }

    async init() {
        await this.checkServerStatus();
        this.setupEventListeners();
        await this.loadTasks();
        await this.loadStats();
        this.updateUI();
    }

    // Server Status Check
    async checkServerStatus() {
        const statusEl = document.getElementById('server-status');
        try {
            const response = await fetch(`${this.API_BASE_URL}/health`);
            if (response.ok) {
                statusEl.textContent = 'Connected';
                statusEl.classList.add('connected');
            } else {
                statusEl.textContent = 'Server Error';
            }
        } catch (error) {
            statusEl.textContent = 'Disconnected';
            this.showNotification('Cannot connect to server', 'error');
        }
    }

    // Setup Event Listeners
    setupEventListeners() {
        // Task Form
        document.getElementById('task-form').addEventListener('submit', (e) => this.handleTaskSubmit(e));
        document.getElementById('cancel-edit').addEventListener('click', () => this.cancelEdit());
        document.getElementById('clear-form').addEventListener('click', () => this.clearForm());
        
        // Priority Buttons
        document.querySelectorAll('.priority-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.setPriority(e));
        });

        // Filter Controls
        document.querySelectorAll('.filter-tag').forEach(tag => {
            tag.addEventListener('click', (e) => this.handleFilterChange(e));
        });

        // Priority Select Dropdown
        document.getElementById('priority-select').addEventListener('change', (e) => {
            this.filters.priority = e.target.value ? [e.target.value] : [];
            this.loadTasks();
        });

        // Category Select
        document.getElementById('category-select').addEventListener('change', (e) => {
            this.filters.category = e.target.value || '';
            this.loadTasks();
        });

        // Sort Select
        document.getElementById('sort-select').addEventListener('change', (e) => {
            this.filters.sort = this.mapSortValue(e.target.value);
            this.loadTasks();
        });

        // Search Input
        const searchInput = document.getElementById('search-input');
        let searchTimeout;
        searchInput.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                this.filters.search = e.target.value.trim();
                this.loadTasks();
            }, 500);
        });

        // Refresh Button
        document.getElementById('refresh-tasks').addEventListener('click', () => {
            this.loadTasks();
            this.loadStats();
        });

        // Add First Task Button
        document.getElementById('add-first-task').addEventListener('click', () => {
            document.querySelector('.task-form-section').scrollIntoView({ behavior: 'smooth' });
            document.getElementById('title').focus();
        });

        // Toggle Form Button
        document.getElementById('toggle-form').addEventListener('click', () => {
            const form = document.getElementById('task-form');
            const icon = document.querySelector('#toggle-form i');
            form.style.display = form.style.display === 'none' ? 'block' : 'none';
            icon.classList.toggle('fa-chevron-down');
            icon.classList.toggle('fa-chevron-up');
        });

        // Bulk Actions
        document.getElementById('bulk-complete').addEventListener('click', () => this.bulkComplete());
        document.getElementById('bulk-delete').addEventListener('click', () => this.bulkDelete());
        document.getElementById('clear-selection').addEventListener('click', () => this.clearSelection());

        // Pagination
        document.getElementById('prev-page').addEventListener('click', () => this.changePage(-1));
        document.getElementById('next-page').addEventListener('click', () => this.changePage(1));
    }

    // Map sort value to API format
    mapSortValue(uiValue) {
        const map = {
            '-createdAt': '-createdAt',
            'createdAt': 'createdAt',
            'priority': 'priority',
            'dueDate': 'dueDate',
            'title': 'title'
        };
        return map[uiValue] || '-createdAt';
    }

    // Handle Task Submission
    async handleTaskSubmit(e) {
        e.preventDefault();
        
        const formData = {
            title: document.getElementById('title').value.trim(),
            description: document.getElementById('description').value.trim() || null,
            priority: document.getElementById('priority').value,
            category: document.getElementById('category').value,
            tags: document.getElementById('tags').value
                .split(',')
                .map(tag => tag.trim())
                .filter(tag => tag.length > 0),
            dueDate: document.getElementById('due-date').value || null
        };

        if (!formData.title) {
            this.showNotification('Task title is required', 'error');
            return;
        }

        try {
            this.showLoading(true);
            
            if (this.editingTaskId) {
                // Update existing task
                await this.updateTask(this.editingTaskId, formData);
                this.showNotification('Task updated successfully!', 'success');
                this.cancelEdit();
            } else {
                // Create new task
                await this.createTask(formData);
                this.showNotification('Task added successfully!', 'success');
            }

            this.clearForm();
            await this.loadTasks();
            await this.loadStats();
            
        } catch (error) {
            this.showNotification(`Error: ${error.message}`, 'error');
        } finally {
            this.showLoading(false);
        }
    }

    // Set Priority
    setPriority(e) {
        const buttons = document.querySelectorAll('.priority-btn');
        buttons.forEach(btn => btn.classList.remove('active'));
        
        const button = e.target.closest('.priority-btn');
        button.classList.add('active');
        
        document.getElementById('priority').value = button.dataset.priority;
    }

    // Handle Filter Change
    handleFilterChange(e) {
        const filter = e.target.dataset.filter;
        
        // Update active state
        document.querySelectorAll('.filter-tag').forEach(tag => {
            tag.classList.remove('active');
        });
        e.target.classList.add('active');

        // Update filters
        switch (filter) {
            case 'all':
                this.filters.completed = undefined;
                this.filters.overdue = false;
                break;
            case 'pending':
                this.filters.completed = false;
                this.filters.overdue = false;
                break;
            case 'completed':
                this.filters.completed = true;
                this.filters.overdue = false;
                break;
            case 'overdue':
                this.filters.completed = false;
                this.filters.overdue = true;
                break;
        }

        this.loadTasks();
    }

    // Load Tasks from API
    async loadTasks() {
        try {
            this.showLoading(true);
            
            // Build query parameters
            const params = new URLSearchParams({
                page: this.currentPage,
                limit: this.pageSize,
                sort: this.filters.sort
            });

            if (this.filters.completed !== undefined) {
                params.append('completed', this.filters.completed);
            }

            if (this.filters.priority.length > 0) {
                params.append('priority', this.filters.priority.join(','));
            }

            if (this.filters.category) {
                params.append('category', this.filters.category);
            }

            if (this.filters.search) {
                params.append('search', this.filters.search);
            }

            if (this.filters.overdue) {
                params.append('overdue', 'true');
            }

            const response = await fetch(`${this.API_BASE_URL}/tasks?${params}`);
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const result = await response.json();
            
            if (!result.success) {
                throw new Error(result.error || 'Failed to load tasks');
            }

            this.displayTasks(result.data);
            this.updatePagination(result);
            
            // Check for overdue tasks and show notifications
            this.checkOverdueTasks(result.data);
            
        } catch (error) {
            console.error('Error loading tasks:', error);
            this.showNotification(`Error loading tasks: ${error.message}`, 'error');
            this.displayTasks([]);
        } finally {
            this.showLoading(false);
        }
    }

    // Check for Overdue Tasks and Show Notifications
    checkOverdueTasks(tasks) {
        if (!tasks || tasks.length === 0) return;

        const now = new Date();
        const overdueTasks = tasks.filter(task => {
            if (task.completed || !task.dueDate) return false;
            
            const dueDate = new Date(task.dueDate);
            return dueDate < now;
        });

        // Update badge count
        const badgeEl = document.getElementById('overdue-count');
        if (badgeEl) {
            badgeEl.textContent = overdueTasks.length;
            if (overdueTasks.length > 0) {
                badgeEl.parentElement.classList.add('has-notifications');
            } else {
                badgeEl.parentElement.classList.remove('has-notifications');
            }
        }

        // Show notification for each overdue task (only once per session)
        if (overdueTasks.length > 0) {
            const storageKey = 'notifiedOverdueTaskIds';
            const notifiedIds = JSON.parse(localStorage.getItem(storageKey) || '[]');
            
            overdueTasks.forEach(task => {
                // Only show notification if we haven't already notified for this task
                if (!notifiedIds.includes(task._id)) {
                    const daysOverdue = Math.floor((now - new Date(task.dueDate)) / (1000 * 60 * 60 * 24));
                    this.showNotification(
                        `Task "${task.title}" is overdue by ${daysOverdue} day${daysOverdue > 1 ? 's' : ''}!`,
                        'warning',
                        10000 // 10 seconds
                    );
                    
                    // Mark as notified
                    notifiedIds.push(task._id);
                }
            });
            
            // Update storage
            localStorage.setItem(storageKey, JSON.stringify(notifiedIds));
        }
    }

    // Display Tasks
    displayTasks(tasks) {
        const tasksList = document.getElementById('tasks-list');
        
        if (!tasks || tasks.length === 0) {
            tasksList.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">
                        <i class="fas fa-clipboard-list"></i>
                    </div>
                    <h3>No tasks found</h3>
                    <p>Try changing your filters or add a new task</p>
                    <button class="btn btn-primary" id="add-task-empty">
                        <i class="fas fa-plus"></i> Add New Task
                    </button>
                </div>
            `;
            
            document.getElementById('add-task-empty')?.addEventListener('click', () => {
                document.querySelector('.task-form-section').scrollIntoView({ behavior: 'smooth' });
                document.getElementById('title').focus();
            });
            
            document.getElementById('pagination').style.display = 'none';
            return;
        }

        tasksList.innerHTML = '';
        
        tasks.forEach(task => {
            const taskElement = this.createTaskElement(task);
            tasksList.appendChild(taskElement);
        });

        document.getElementById('pagination').style.display = 'flex';
    }

    // Create Task Element
    createTaskElement(task) {
        const isSelected = this.selectedTasks.has(task._id);
        const isOverdue = task.isOverdue;
        const daysRemaining = task.daysRemaining;
        
        const taskElement = document.createElement('div');
        taskElement.className = `task-item ${task.priority}-priority ${task.completed ? 'completed' : ''}`;
        taskElement.dataset.id = task._id;
        
        // Format dates
        const createdAt = new Date(task.createdAt).toLocaleDateString();
        const dueDate = task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'No due date';
        
        // Create priority badge
        const priorityColors = {
            high: 'danger',
            medium: 'warning',
            low: 'success'
        };
        
        taskElement.innerHTML = `
            <input type="checkbox" class="task-checkbox" ${isSelected ? 'checked' : ''}>
            <div class="task-content">
                <div class="task-title ${task.completed ? 'completed' : ''}">
                    ${this.escapeHtml(task.title)}
                    ${isOverdue ? '<span class="badge overdue">OVERDUE</span>' : ''}
                </div>
                ${task.description ? `<p class="task-description">${this.escapeHtml(task.description)}</p>` : ''}
                <div class="task-meta">
                    <span class="task-tag priority-${task.priority}">
                        <i class="fas fa-flag"></i> ${task.priority.toUpperCase()}
                    </span>
                    ${task.category ? `<span class="task-tag">${this.escapeHtml(task.category)}</span>` : ''}
                    ${task.tags && task.tags.length > 0 ? task.tags.map(tag => `
                        <span class="task-tag">${this.escapeHtml(tag)}</span>
                    `).join('') : ''}
                    <span class="task-due">
                        <i class="far fa-calendar"></i> ${dueDate}
                        ${daysRemaining !== null && !task.completed ? `
                            <span class="days-remaining ${isOverdue ? 'overdue' : ''}">
                                (${isOverdue ? 'Overdue' : `${daysRemaining} days left`})
                            </span>
                        ` : ''}
                    </span>
                    <span class="task-created">
                        <i class="far fa-clock"></i> ${createdAt}
                    </span>
                </div>
            </div>
            <div class="task-actions">
                <button class="action-btn complete" title="${task.completed ? 'Mark as Pending' : 'Mark as Complete'}">
                    <i class="fas ${task.completed ? 'fa-undo' : 'fa-check'}"></i>
                </button>
                <button class="action-btn edit" title="Edit Task">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="action-btn delete" title="Delete Task">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `;
        
        // Add event listeners
        const checkbox = taskElement.querySelector('.task-checkbox');
        checkbox.addEventListener('change', (e) => this.toggleTaskSelection(task._id, e.target.checked));
        
        const completeBtn = taskElement.querySelector('.action-btn.complete');
        completeBtn.addEventListener('click', () => this.toggleTaskCompletion(task._id));
        
        const editBtn = taskElement.querySelector('.action-btn.edit');
        editBtn.addEventListener('click', () => this.editTask(task));
        
        const deleteBtn = taskElement.querySelector('.action-btn.delete');
        deleteBtn.addEventListener('click', () => this.deleteTask(task._id));
        
        return taskElement;
    }

    // Toggle Task Selection
    toggleTaskSelection(taskId, isSelected) {
        if (isSelected) {
            this.selectedTasks.add(taskId);
        } else {
            this.selectedTasks.delete(taskId);
        }
        this.updateBulkActions();
    }

    // Update Bulk Actions UI
    updateBulkActions() {
        const bulkActions = document.getElementById('bulk-actions');
        const selectedCount = document.getElementById('selected-count');
        
        if (this.selectedTasks.size > 0) {
            bulkActions.style.display = 'block';
            selectedCount.textContent = this.selectedTasks.size;
        } else {
            bulkActions.style.display = 'none';
        }
    }

    // Clear Selection
    clearSelection() {
        this.selectedTasks.clear();
        document.querySelectorAll('.task-checkbox').forEach(checkbox => {
            checkbox.checked = false;
        });
        this.updateBulkActions();
    }

    // Bulk Complete
    async bulkComplete() {
        if (this.selectedTasks.size === 0) return;
        
        if (!confirm(`Mark ${this.selectedTasks.size} task(s) as complete?`)) {
            return;
        }
        
        try {
            this.showLoading(true);
            
            const response = await fetch(`${this.API_BASE_URL}/tasks/bulk`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    operation: 'complete',
                    ids: Array.from(this.selectedTasks)
                })
            });
            
            if (!response.ok) throw new Error('Failed to complete tasks');
            
            const result = await response.json();
            this.showNotification(result.message, 'success');
            
            this.clearSelection();
            await this.loadTasks();
            await this.loadStats();
            
        } catch (error) {
            this.showNotification(`Error: ${error.message}`, 'error');
        } finally {
            this.showLoading(false);
        }
    }

    // Bulk Delete
    async bulkDelete() {
        if (this.selectedTasks.size === 0) return;
        
        if (!confirm(`Delete ${this.selectedTasks.size} task(s)? This action cannot be undone.`)) {
            return;
        }
        
        try {
            this.showLoading(true);
            
            const response = await fetch(`${this.API_BASE_URL}/tasks/bulk`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    operation: 'delete',
                    ids: Array.from(this.selectedTasks)
                })
            });
            
            if (!response.ok) throw new Error('Failed to delete tasks');
            
            const result = await response.json();
            this.showNotification(result.message, 'success');
            
            this.clearSelection();
            await this.loadTasks();
            await this.loadStats();
            
        } catch (error) {
            this.showNotification(`Error: ${error.message}`, 'error');
        } finally {
            this.showLoading(false);
        }
    }

    // Toggle Task Completion
    async toggleTaskCompletion(taskId) {
        try {
            const response = await fetch(`${this.API_BASE_URL}/tasks/${taskId}/toggle`, {
                method: 'PATCH'
            });
            
            if (!response.ok) throw new Error('Failed to toggle task');
            
            await this.loadTasks();
            await this.loadStats();
            this.showNotification('Task status updated', 'success');
            
        } catch (error) {
            this.showNotification(`Error: ${error.message}`, 'error');
        }
    }

    // Edit Task
    editTask(task) {
        // Populate form
        document.getElementById('title').value = task.title;
        document.getElementById('description').value = task.description || '';
        document.getElementById('category').value = task.category || 'general';
        document.getElementById('tags').value = task.tags?.join(', ') || '';
        
        // Set priority
        document.querySelectorAll('.priority-btn').forEach(btn => {
            btn.classList.remove('active');
            if (btn.dataset.priority === task.priority) {
                btn.classList.add('active');
            }
        });
        document.getElementById('priority').value = task.priority;
        
        // Set due date
        if (task.dueDate) {
            const dueDate = new Date(task.dueDate);
            document.getElementById('due-date').value = dueDate.toISOString().split('T')[0];
        } else {
            document.getElementById('due-date').value = '';
        }
        
        // Update UI for edit mode
        this.editingTaskId = task._id;
        document.querySelector('.btn-primary i').className = 'fas fa-save';
        document.querySelector('.btn-primary').innerHTML = '<i class="fas fa-save"></i> Update Task';
        document.getElementById('cancel-edit').style.display = 'flex';
        
        // Scroll to form
        document.querySelector('.task-form-section').scrollIntoView({ behavior: 'smooth' });
        document.getElementById('title').focus();
    }

    // Cancel Edit
    cancelEdit() {
        this.clearForm();
        this.editingTaskId = null;
        document.querySelector('.btn-primary i').className = 'fas fa-plus';
        document.querySelector('.btn-primary').innerHTML = '<i class="fas fa-plus"></i> Add Task';
        document.getElementById('cancel-edit').style.display = 'none';
    }

    // Clear Form
    clearForm() {
        document.getElementById('task-form').reset();
        document.querySelectorAll('.priority-btn').forEach(btn => {
            btn.classList.remove('active');
            if (btn.dataset.priority === 'medium') {
                btn.classList.add('active');
            }
        });
        document.getElementById('priority').value = 'medium';
    }

    // Delete Task
    async deleteTask(taskId) {
        if (!confirm('Are you sure you want to delete this task? This action cannot be undone.')) {
            return;
        }
        
        try {
            const response = await fetch(`${this.API_BASE_URL}/tasks/${taskId}`, {
                method: 'DELETE'
            });
            
            if (!response.ok) throw new Error('Failed to delete task');
            
            // Remove from selected tasks if present
            this.selectedTasks.delete(taskId);
            
            await this.loadTasks();
            await this.loadStats();
            this.showNotification('Task deleted successfully', 'success');
            
        } catch (error) {
            this.showNotification(`Error: ${error.message}`, 'error');
        }
    }

    // Create Task
    async createTask(taskData) {
        const response = await fetch(`${this.API_BASE_URL}/tasks`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(taskData)
        });
        
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to create task');
        }
        
        return await response.json();
    }

    // Update Task
    async updateTask(taskId, taskData) {
        const response = await fetch(`${this.API_BASE_URL}/tasks/${taskId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(taskData)
        });
        
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to update task');
        }
        
        return await response.json();
    }

    // Load Statistics
    async loadStats() {
        try {
            const response = await fetch(`${this.API_BASE_URL}/tasks/stats`);
            
            if (!response.ok) throw new Error('Failed to load stats');
            
            const result = await response.json();
            
            if (result.success) {
                const stats = result.data;
                document.getElementById('total-tasks').textContent = stats.total[0]?.count || 0;
                document.getElementById('completed-tasks').textContent = stats.completed[0]?.count || 0;
                document.getElementById('pending-tasks').textContent = stats.pending[0]?.count || 0;
                document.getElementById('overdue-tasks').textContent = stats.overdue[0]?.count || 0;
                
                // Update priority distribution if needed
                if (stats.byPriority) {
                    // Could create a chart here if you want
                }
            }
        } catch (error) {
            console.error('Error loading stats:', error);
        }
    }

    // Update Pagination
    updatePagination(result) {
        this.totalPages = result.totalPages;
        this.currentPage = result.currentPage;
        
        const currentPageEl = document.getElementById('current-page');
        const totalPagesEl = document.getElementById('total-pages');
        const prevBtn = document.getElementById('prev-page');
        const nextBtn = document.getElementById('next-page');
        
        currentPageEl.textContent = this.currentPage;
        totalPagesEl.textContent = this.totalPages;
        
        prevBtn.disabled = this.currentPage <= 1;
        nextBtn.disabled = this.currentPage >= this.totalPages;
        
        if (this.totalPages <= 1) {
            document.getElementById('pagination').style.display = 'none';
        }
    }

    // Change Page
    changePage(delta) {
        const newPage = this.currentPage + delta;
        if (newPage >= 1 && newPage <= this.totalPages) {
            this.currentPage = newPage;
            this.loadTasks();
        }
    }

    // Update UI
    updateUI() {
        // Update any dynamic UI elements
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('due-date').min = today;
    }

    // Show Notification
    showNotification(message, type = 'info', duration = 5000) {
        const container = document.getElementById('notification-container');
        
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        
        // Add icon based on type
        let icon = 'fa-info-circle';
        if (type === 'success') icon = 'fa-check-circle';
        else if (type === 'error') icon = 'fa-exclamation-circle';
        else if (type === 'warning') icon = 'fa-exclamation-triangle';
        
        notification.innerHTML = `
            <div class="notification-content">
                <div class="notification-icon">
                    <i class="fas ${icon}"></i>
                </div>
                <div class="notification-message">
                    <p>${this.escapeHtml(message)}</p>
                </div>
                <button class="notification-close">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        `;
        
        container.appendChild(notification);
        
        // Trigger slide-in animation
        setTimeout(() => {
            notification.classList.add('show');
        }, 10);
        
        // Close button handler
        notification.querySelector('.notification-close').addEventListener('click', () => {
            notification.classList.remove('show');
            setTimeout(() => {
                notification.remove();
            }, 300);
        });
        
        // Auto-remove after duration
        if (duration > 0) {
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.classList.remove('show');
                    setTimeout(() => {
                        if (notification.parentNode) {
                            notification.remove();
                        }
                    }, 300);
                }
            }, duration);
        }
    }

    // Show Loading
    showLoading(show) {
        const overlay = document.getElementById('loading-overlay');
        if (show) {
            overlay.classList.add('active');
        } else {
            overlay.classList.remove('active');
        }
    }

    // Escape HTML
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    const app = new TodoApp();
    window.todoApp = app; // Make it accessible globally for debugging
});