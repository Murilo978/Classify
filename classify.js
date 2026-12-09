        // ===== Estado =====
        let tasks = [];
        let currentFilter = 'all';
        let editingTaskId = null;
        let contextTaskId = null;

        // ===== Ordem de alternância: urgent -> attention -> relaxed -> urgent =====
        const STATUS_CYCLE = {
            urgent: 'attention',
            attention: 'relaxed',
            relaxed: 'urgent'
        };

        // ===== Persistência =====
        function loadTasks() {
            try {
                const saved = localStorage.getItem('classify_tasks_v5');
                if (saved) {
                    const parsed = JSON.parse(saved);
                    if (Array.isArray(parsed)) tasks = parsed;
                }
            } catch (e) {
                console.error('Erro ao carregar tarefas:', e);
                tasks = [];
            }
        }

        function saveTasks() {
            try {
                localStorage.setItem('classify_tasks_v5', JSON.stringify(tasks));
            } catch (e) {
                console.error('Erro ao salvar tarefas:', e);
            }
            updateEmptyHint();
        }

        // ===== Helpers =====
        function escapeHtml(str) {
            if (!str) return '';
            return str
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#039;');
        }

        function getStatusLabel(status) {
            const map = {
                urgent: 'Urgent',
                attention: 'Attention',
                relaxed: 'Relaxed'
            };
            return map[status] || 'Relaxed';
        }

        function updateEmptyHint() {
            const hint = document.getElementById('empty-hint');
            const hasVisible = getFilteredTasks().length > 0;
            hint.style.opacity = (tasks.length === 0 || !hasVisible) ? '1' : '0';
        }

        function getFilteredTasks() {
            if (currentFilter === 'all') return tasks;
            return tasks.filter(t => t.status === currentFilter);
        }

        // ===== Alternar prioridade =====
        function cyclePriority(taskId) {
            const task = tasks.find(t => t.id === taskId);
            if (!task) return;
            task.status = STATUS_CYCLE[task.status] || 'urgent';
            saveTasks();
            renderBoard();
        }

        // ===== Render =====
        function renderBoard() {
            const board = document.getElementById('board');
            board.innerHTML = '';

            const filtered = getFilteredTasks();

            filtered.forEach((task, index) => {
                const card = document.createElement('div');
                card.className = 'task-card';
                card.setAttribute('data-id', task.id);
                card.style.animationDelay = `${index * 0.03}s`;

                card.innerHTML = `
                    <div class="priority-hit" data-priority="${task.id}">
                        <span class="priority-dot ${task.status}"></span>
                    </div>
                    <h3 class="card-title">${escapeHtml(task.title)}</h3>
                    <div class="card-divider"></div>
                    <p class="card-desc">${task.desc ? escapeHtml(task.desc) : '<span style="color:#BBB;font-style:italic;">Sem descrição</span>'}</p>
                `;

                // Clique no card -> leitura
                card.addEventListener('click', (e) => {
                    if (e.button !== 0) return;
                    if (e.target.closest('.priority-hit')) return;
                    openReadModal(task.id);
                });

                // Clique direito -> context menu
                card.addEventListener('contextmenu', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    openContextMenu(e.clientX, e.clientY, task.id);
                });

                // Clique no hit target da bolinha -> alterna prioridade
                const priorityHit = card.querySelector('.priority-hit');
                priorityHit.addEventListener('click', (e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    cyclePriority(task.id);
                });

                board.appendChild(card);
            });

            updateEmptyHint();
        }

        // ===== Modal Criar / Editar =====
        function openModal(taskId = null) {
            const modal = document.getElementById('task-modal');
            const titleInput = document.getElementById('task-title');
            const descInput = document.getElementById('task-desc');
            const modalTitle = document.getElementById('modal-title-text');
            const submitBtn = document.getElementById('modal-submit-btn');

            editingTaskId = taskId;

            if (taskId) {
                const task = tasks.find(t => t.id === taskId);
                if (!task) return;
                modalTitle.textContent = 'Editar Tarefa';
                titleInput.value = task.title;
                descInput.value = task.desc || '';
                setStatusSelection(task.status);
                submitBtn.textContent = 'Salvar';
            } else {
                modalTitle.textContent = 'Nova Tarefa';
                titleInput.value = '';
                descInput.value = '';
                setStatusSelection('relaxed');
                submitBtn.textContent = 'Criar';
            }

            modal.classList.add('active');
            titleInput.focus();
        }

        function closeModal() {
            const modal = document.getElementById('task-modal');
            modal.classList.remove('active');
            editingTaskId = null;
            document.getElementById('task-form').reset();
        }

        function setStatusSelection(status) {
            document.querySelectorAll('.status-option').forEach(btn => {
                btn.classList.toggle('selected', btn.dataset.status === status);
            });
        }

        function getSelectedStatus() {
            const selected = document.querySelector('.status-option.selected');
            return selected ? selected.dataset.status : 'relaxed';
        }

        // ===== Submit =====
        function handleSubmit(e) {
            e.preventDefault();
            const title = document.getElementById('task-title').value.trim();
            const desc = document.getElementById('task-desc').value.trim();
            const status = getSelectedStatus();

            if (!title) return;

            if (editingTaskId) {
                const task = tasks.find(t => t.id === editingTaskId);
                if (task) {
                    task.title = title;
                    task.desc = desc;
                    task.status = status;
                }
            } else {
                tasks.push({
                    id: 'task_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
                    title,
                    desc,
                    status,
                    createdAt: Date.now()
                });
            }

            saveTasks();
            closeModal();
            renderBoard();
        }

        // ===== Modal Leitura =====
        function openReadModal(taskId) {
            const task = tasks.find(t => t.id === taskId);
            if (!task) return;

            document.getElementById('read-title').textContent = task.title;
            const readStatus = document.getElementById('read-status');
            const statusClass = `status-${task.status}`;
            readStatus.className = `read-status ${statusClass}`;
            readStatus.innerHTML = `<span class="dot"></span> ${getStatusLabel(task.status)}`;

            const readDesc = document.getElementById('read-desc');
            readDesc.textContent = task.desc || '(Sem descrição)';

            document.getElementById('read-modal').classList.add('active');
        }

        function closeReadModal() {
            document.getElementById('read-modal').classList.remove('active');
        }

        // ===== Context Menu =====
        function openContextMenu(x, y, taskId) {
            contextTaskId = taskId;
            const menu = document.getElementById('context-menu');
            menu.classList.add('active');

            const menuWidth = 150;
            const menuHeight = 96;
            const padding = 8;

            let left = x;
            let top = y;

            if (left + menuWidth > window.innerWidth - padding) {
                left = window.innerWidth - menuWidth - padding;
            }
            if (top + menuHeight > window.innerHeight - padding) {
                top = window.innerHeight - menuHeight - padding;
            }

            menu.style.left = left + 'px';
            menu.style.top = top + 'px';
        }

        function closeContextMenu() {
            document.getElementById('context-menu').classList.remove('active');
            contextTaskId = null;
        }

        // ===== Ações =====
        function deleteTask(taskId) {
            tasks = tasks.filter(t => t.id !== taskId);
            saveTasks();
            renderBoard();
            closeContextMenu();
        }

        function editTask(taskId) {
            closeContextMenu();
            openModal(taskId);
        }

        // ===== Event Listeners =====
        window.addEventListener('DOMContentLoaded', () => {
            loadTasks();
            renderBoard();

            document.getElementById('fab-add').addEventListener('click', () => openModal());

            document.querySelectorAll('.filter-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    currentFilter = btn.dataset.filter;
                    renderBoard();
                });
            });

            document.querySelectorAll('.status-option').forEach(btn => {
                btn.addEventListener('click', () => setStatusSelection(btn.dataset.status));
            });

            document.getElementById('ctx-edit').addEventListener('click', () => {
                if (contextTaskId) editTask(contextTaskId);
            });

            document.getElementById('ctx-delete').addEventListener('click', () => {
                if (contextTaskId) deleteTask(contextTaskId);
            });

            document.addEventListener('click', (e) => {
                if (!e.target.closest('#context-menu')) closeContextMenu();
            });

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    closeContextMenu();
                    closeModal();
                    closeReadModal();
                }
            });

            document.getElementById('task-modal').addEventListener('click', (e) => {
                if (e.target === e.currentTarget) closeModal();
            });
            document.getElementById('read-modal').addEventListener('click', (e) => {
                if (e.target === e.currentTarget) closeReadModal();
            });

            document.getElementById('board').addEventListener('contextmenu', (e) => {
                if (!e.target.closest('.task-card')) e.preventDefault();
            });
        });
