// GrokOS - Sistema Operacional Web Completo v1.1
let windows = {};
let windowCounter = 0;
let zIndex = 100;
let currentUser = localStorage.getItem('grokos_user') || "Usuário";

// Boot sequence
window.addEventListener('load', () => {
    setTimeout(() => {
        document.getElementById('boot-screen').classList.add('hidden');
        document.getElementById('login-screen').classList.remove('hidden');
        // Restore username
        const savedUser = localStorage.getItem('grokos_user');
        if (savedUser) document.getElementById('username').value = savedUser;
    }, 3500);
});

// Login
document.getElementById('login-btn').addEventListener('click', login);
document.getElementById('password').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') login();
});

function login() {
    const username = document.getElementById('username').value.trim() || "Usuário";
    currentUser = username;
    localStorage.setItem('grokos_user', username);
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('desktop').classList.remove('hidden');
    updateClock();
    setInterval(updateClock, 1000);
}

// Clock
function updateClock() {
    const now = new Date();
    const time = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    document.getElementById('clock').textContent = time;
}

// Start Menu
const startBtn = document.getElementById('start-btn');
const startMenu = document.getElementById('start-menu');

startBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    startMenu.classList.toggle('hidden');
});

document.addEventListener('click', () => {
    startMenu.classList.add('hidden');
});

startMenu.addEventListener('click', (e) => e.stopPropagation());

// Logout
document.getElementById('logout-btn').addEventListener('click', () => {
    location.reload();
});

// Open apps from icons (single click) and start menu
document.querySelectorAll('.icon').forEach(icon => {
    icon.addEventListener('click', (e) => {
        e.stopPropagation();
        document.querySelectorAll('.icon').forEach(i => i.style.background = '');
        icon.style.background = 'rgba(255,255,255,0.15)';
        openApp(icon.dataset.app);
    });
});

document.querySelectorAll('.start-app').forEach(el => {
    el.addEventListener('click', (e) => {
        e.stopPropagation();
        openApp(el.dataset.app);
        startMenu.classList.add('hidden');
    });
});

function openApp(appName) {
    const id = `win-${++windowCounter}`;
    const windowEl = createWindow(id, appName);
    document.getElementById('windows-container').appendChild(windowEl);
    windows[id] = { el: windowEl, app: appName, minimized: false };
    addToTaskbar(id, appName);
    focusWindow(id);
    loadAppContent(id, appName);
}

function createWindow(id, appName) {
    const titles = {
        explorer: '📁 Arquivos',
        notepad: '📝 Bloco de Notas',
        todo: '✅ Tarefas',
        calculator: '🧮 Calculadora',
        terminal: '💻 Terminal',
        browser: '🌐 Navegador',
        paint: '🎨 Paint',
        settings: '⚙️ Configurações',
        snake: '🐍 Snake'
    };

    const win = document.createElement('div');
    win.className = 'window';
    win.id = id;
    win.style.top = `${80 + (windowCounter % 5) * 30}px`;
    win.style.left = `${100 + (windowCounter % 5) * 40}px`;
    win.style.width = '600px';
    win.style.height = '400px';
    win.style.zIndex = ++zIndex;

    win.innerHTML = `
        <div class="window-header">
            <div class="window-title">${titles[appName] || appName}</div>
            <div class="window-controls">
                <button class="window-control minimize" data-action="minimize">−</button>
                <button class="window-control maximize" data-action="maximize">□</button>
                <button class="window-control close" data-action="close">×</button>
            </div>
        </div>
        <div class="window-content" id="content-${id}"></div>
    `;

    makeDraggable(win);

    win.querySelectorAll('.window-control').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const action = btn.dataset.action;
            if (action === 'close') closeWindow(id);
            if (action === 'minimize') minimizeWindow(id);
            if (action === 'maximize') toggleMaximize(id);
        });
    });

    win.addEventListener('mousedown', () => focusWindow(id));

    return win;
}

function makeDraggable(win) {
    const header = win.querySelector('.window-header');
    let isDragging = false;
    let startX, startY, initialX, initialY;

    header.addEventListener('mousedown', (e) => {
        if (win.classList.contains('maximized')) return;
        isDragging = true;
        startX = e.clientX;
        startY = e.clientY;
        initialX = win.offsetLeft;
        initialY = win.offsetTop;
        focusWindow(win.id);
    });

    document.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        win.style.left = `${initialX + dx}px`;
        win.style.top = `${initialY + dy}px`;
    });

    document.addEventListener('mouseup', () => {
        isDragging = false;
    });
}

function focusWindow(id) {
    const win = windows[id]?.el;
    if (!win) return;
    win.style.zIndex = ++zIndex;
    document.querySelectorAll('.taskbar-app').forEach(el => el.classList.remove('active'));
    const task = document.querySelector(`[data-window="${id}"]`);
    if (task) task.classList.add('active');
}

function closeWindow(id) {
    const win = windows[id]?.el;
    if (win) win.remove();
    delete windows[id];
    const task = document.querySelector(`[data-window="${id}"]`);
    if (task) task.remove();
}

function minimizeWindow(id) {
    const win = windows[id]?.el;
    if (win) {
        win.style.display = 'none';
        windows[id].minimized = true;
        const task = document.querySelector(`[data-window="${id}"]`);
        if (task) task.classList.remove('active');
    }
}

function toggleMaximize(id) {
    const win = windows[id]?.el;
    if (win) {
        win.classList.toggle('maximized');
    }
}

function addToTaskbar(id, appName) {
    const titles = {
        explorer: 'Arquivos',
        notepad: 'Notas',
        todo: 'Tarefas',
        calculator: 'Calc',
        terminal: 'Terminal',
        browser: 'Web',
        paint: 'Paint',
        settings: 'Config',
        snake: 'Snake'
    };
    const icons = {
        explorer: '📁',
        notepad: '📝',
        todo: '✅',
        calculator: '🧮',
        terminal: '💻',
        browser: '🌐',
        paint: '🎨',
        settings: '⚙️',
        snake: '🐍'
    };

    const task = document.createElement('div');
    task.className = 'taskbar-app active';
    task.dataset.window = id;
    task.innerHTML = `${icons[appName] || '📄'} ${titles[appName] || appName}`;
    task.addEventListener('click', () => {
        const winData = windows[id];
        if (!winData) return;
        if (winData.minimized) {
            winData.el.style.display = 'flex';
            winData.minimized = false;
            focusWindow(id);
        } else {
            focusWindow(id);
        }
    });
    document.getElementById('taskbar-apps').appendChild(task);
}

function loadAppContent(id, appName) {
    const content = document.getElementById(`content-${id}`);
    if (!content) return;
    switch (appName) {
        case 'explorer':
            content.innerHTML = `
                <h3>Este Computador</h3>
                <ul class="file-list">
                    <li class="file-item">📁 Documentos</li>
                    <li class="file-item">📁 Imagens</li>
                    <li class="file-item">📁 Downloads</li>
                    <li class="file-item">📁 Música</li>
                    <li class="file-item">📁 Vídeos</li>
                    <li class="file-item">📄 leia-me.txt</li>
                </ul>
                <p style="margin-top:15px; font-size:0.85rem; opacity:0.7;">Sistema de arquivos virtual (dados salvos no navegador).</p>
            `;
            break;
        case 'notepad':
            const savedNote = localStorage.getItem('grokos_notepad') || 'Bem-vindo ao Bloco de Notas do GrokOS!\n\nEste é um sistema operacional web completo.\n\nSeu texto é salvo automaticamente.';
            content.innerHTML = `<textarea class="notepad-textarea" id="notepad-${id}" placeholder="Comece a escrever...">${savedNote}</textarea>`;
            const textarea = document.getElementById(`notepad-${id}`);
            textarea.addEventListener('input', () => {
                localStorage.setItem('grokos_notepad', textarea.value);
            });
            break;
        case 'todo':
            content.innerHTML = `
                <div style="display:flex; gap:10px; margin-bottom:15px;">
                    <input type="text" id="todo-input-${id}" placeholder="Nova tarefa..." style="flex:1; padding:10px; border-radius:6px; border:none; background:rgba(255,255,255,0.1); color:white;">
                    <button id="todo-add-${id}" style="padding:10px 20px; background:#00d4ff; border:none; border-radius:6px; color:white; cursor:pointer;">Adicionar</button>
                </div>
                <ul id="todo-list-${id}" class="file-list"></ul>
            `;
            initTodo(id);
            break;
        case 'calculator':
            content.innerHTML = `
                <div class="calc-display" id="calc-display-${id}">0</div>
                <div class="calc-buttons">
                    ${['7','8','9','/','4','5','6','*','1','2','3','-','0','.','=','+','C'].map(btn => 
                        `<button class="calc-btn ${['/','*','-','+'].includes(btn) ? 'operator' : ''} ${btn === '=' ? 'equals' : ''}" data-val="${btn}">${btn}</button>`
                    ).join('')}
                </div>
            `;
            initCalculator(id);
            break;
        case 'terminal':
            content.innerHTML = `
                <div class="terminal-output" id="term-out-${id}">GrokOS Terminal v1.1\nDigite 'help' para ver comandos.\n\n</div>
                <input class="terminal-input" id="term-in-${id}" placeholder="$ ">
            `;
            initTerminal(id);
            break;
        case 'browser':
            content.innerHTML = `
                <input class="browser-url" id="url-${id}" placeholder="Digite uma URL ou pesquise..." value="https://example.com">
                <iframe src="https://example.com" style="width:100%; height:300px; border:none; background:white; border-radius:8px;" id="iframe-${id}"></iframe>
                <p style="margin-top:10px; font-size:0.8rem; opacity:0.6;">Nota: Alguns sites podem bloquear iframe por segurança.</p>
            `;
            document.getElementById(`url-${id}`).addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    let url = e.target.value;
                    if (!url.startsWith('http')) url = 'https://' + url;
                    document.getElementById(`iframe-${id}`).src = url;
                }
            });
            break;
        case 'paint':
            content.innerHTML = `
                <canvas class="paint-canvas" id="canvas-${id}" width="560" height="320"></canvas>
                <div style="margin-top:10px;">
                    <label>Cor: <input type="color" id="color-${id}" value="#000000"></label>
                    <label style="margin-left:15px;">Tamanho: <input type="range" id="size-${id}" min="1" max="20" value="3"></label>
                    <button id="clear-${id}" style="margin-left:15px; padding:5px 15px; background:#ff5f57; border:none; border-radius:5px; color:white; cursor:pointer;">Limpar</button>
                </div>
            `;
            initPaint(id);
            break;
        case 'settings':
            content.innerHTML = `
                <div class="settings-section">
                    <h3>Usuário</h3>
                    <p>Logado como: <strong>${currentUser}</strong></p>
                </div>
                <div class="settings-section">
                    <h3>Armazenamento</h3>
                    <p>Dados salvos localmente no navegador (localStorage).</p>
                    <button id="clear-data-${id}" style="margin-top:10px; padding:8px 16px; background:#ff5f57; border:none; border-radius:6px; color:white; cursor:pointer;">Limpar todos os dados</button>
                </div>
                <div class="settings-section">
                    <h3>Sobre</h3>
                    <p>GrokOS v1.1</p>
                    <p>Sistema Operacional Web Completo</p>
                    <p>Desenvolvido com HTML, CSS e JavaScript</p>
                </div>
            `;
            document.getElementById(`clear-data-${id}`)?.addEventListener('click', () => {
                if (confirm('Tem certeza que deseja limpar todos os dados salvos?')) {
                    localStorage.clear();
                    alert('Dados limpos. Recarregue a página.');
                }
            });
            break;
        case 'snake':
            content.innerHTML = `
                <canvas class="snake-canvas" id="snake-${id}" width="400" height="300"></canvas>
                <p style="margin-top:10px;">Use as setas do teclado para jogar. Clique no canvas e pressione qualquer tecla para começar.</p>
                <p>Pontuação: <span id="score-${id}">0</span></p>
            `;
            initSnake(id);
            break;
    }
}

// Todo App
function initTodo(id) {
    const listEl = document.getElementById(`todo-list-${id}`);
    const input = document.getElementById(`todo-input-${id}`);
    const addBtn = document.getElementById(`todo-add-${id}`);

    function loadTodos() {
        const todos = JSON.parse(localStorage.getItem('grokos_todos') || '[]');
        listEl.innerHTML = '';
        todos.forEach((todo, index) => {
            const li = document.createElement('li');
            li.className = 'file-item';
            li.innerHTML = `
                <span style="flex:1; ${todo.done ? 'text-decoration:line-through; opacity:0.6;' : ''}">${todo.text}</span>
                <button data-index="${index}" class="todo-toggle" style="margin-left:10px; padding:4px 8px; background:#28c840; border:none; border-radius:4px; color:white; cursor:pointer;">${todo.done ? '↩' : '✓'}</button>
                <button data-index="${index}" class="todo-delete" style="margin-left:5px; padding:4px 8px; background:#ff5f57; border:none; border-radius:4px; color:white; cursor:pointer;">✕</button>
            `;
            listEl.appendChild(li);
        });

        listEl.querySelectorAll('.todo-toggle').forEach(btn => {
            btn.addEventListener('click', () => {
                const todos = JSON.parse(localStorage.getItem('grokos_todos') || '[]');
                const idx = parseInt(btn.dataset.index);
                todos[idx].done = !todos[idx].done;
                localStorage.setItem('grokos_todos', JSON.stringify(todos));
                loadTodos();
            });
        });

        listEl.querySelectorAll('.todo-delete').forEach(btn => {
            btn.addEventListener('click', () => {
                const todos = JSON.parse(localStorage.getItem('grokos_todos') || '[]');
                const idx = parseInt(btn.dataset.index);
                todos.splice(idx, 1);
                localStorage.setItem('grokos_todos', JSON.stringify(todos));
                loadTodos();
            });
        });
    }

    function addTodo() {
        const text = input.value.trim();
        if (!text) return;
        const todos = JSON.parse(localStorage.getItem('grokos_todos') || '[]');
        todos.push({ text, done: false });
        localStorage.setItem('grokos_todos', JSON.stringify(todos));
        input.value = '';
        loadTodos();
    }

    addBtn.addEventListener('click', addTodo);
    input.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') addTodo();
    });

    loadTodos();
}

// Calculator
function initCalculator(id) {
    const display = document.getElementById(`calc-display-${id}`);
    let current = '0';
    let prev = '';
    let operator = '';

    document.querySelectorAll(`#content-${id} .calc-btn`).forEach(btn => {
        btn.addEventListener('click', () => {
            const val = btn.dataset.val;
            if (val === 'C') {
                current = '0';
                prev = '';
                operator = '';
            } else if (val === '=') {
                if (operator && prev) {
                    try {
                        current = String(eval(`${prev} ${operator} ${current}`));
                    } catch {
                        current = 'Erro';
                    }
                    operator = '';
                    prev = '';
                }
            } else if (['/','*','-','+'].includes(val)) {
                prev = current;
                operator = val;
                current = '0';
            } else {
                current = current === '0' ? val : current + val;
            }
            display.textContent = current;
        });
    });
}

// Terminal
function initTerminal(id) {
    const input = document.getElementById(`term-in-${id}`);
    const output = document.getElementById(`term-out-${id}`);
    const commands = {
        help: 'Comandos disponíveis:\n  help - mostra esta ajuda\n  clear - limpa o terminal\n  date - mostra a data\n  whoami - mostra o usuário\n  echo [texto] - repete o texto\n  ls - lista arquivos\n  uname - informações do sistema',
        clear: () => { output.textContent = ''; return ''; },
        date: () => new Date().toLocaleString('pt-BR'),
        whoami: () => currentUser,
        uname: () => 'GrokOS 1.1 (WebOS)',
        ls: () => 'documentos/  imagens/  downloads/  leia-me.txt'
    };

    input.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            const cmd = input.value.trim();
            input.value = '';
            output.textContent += `$ ${cmd}\n`;
            
            if (cmd.startsWith('echo ')) {
                output.textContent += cmd.slice(5) + '\n\n';
            } else if (commands[cmd]) {
                const result = typeof commands[cmd] === 'function' ? commands[cmd]() : commands[cmd];
                output.textContent += result + '\n\n';
            } else if (cmd) {
                output.textContent += `comando não encontrado: ${cmd}\n\n`;
            }
            output.scrollTop = output.scrollHeight;
        }
    });
    input.focus();
}

// Paint
function initPaint(id) {
    const canvas = document.getElementById(`canvas-${id}`);
    const ctx = canvas.getContext('2d');
    const colorPicker = document.getElementById(`color-${id}`);
    const sizePicker = document.getElementById(`size-${id}`);
    let drawing = false;

    canvas.addEventListener('mousedown', (e) => {
        drawing = true;
        ctx.beginPath();
        ctx.moveTo(e.offsetX, e.offsetY);
    });

    canvas.addEventListener('mousemove', (e) => {
        if (!drawing) return;
        ctx.lineTo(e.offsetX, e.offsetY);
        ctx.strokeStyle = colorPicker.value;
        ctx.lineWidth = sizePicker.value;
        ctx.lineCap = 'round';
        ctx.stroke();
    });

    canvas.addEventListener('mouseup', () => drawing = false);
    canvas.addEventListener('mouseleave', () => drawing = false);

    document.getElementById(`clear-${id}`).addEventListener('click', () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    });
}

// Snake Game
function initSnake(id) {
    const canvas = document.getElementById(`snake-${id}`);
    const ctx = canvas.getContext('2d');
    const scoreEl = document.getElementById(`score-${id}`);
    let snake = [{x: 10, y: 10}];
    let food = {x: 15, y: 15};
    let dx = 0, dy = 0;
    let score = 0;
    let gameLoop;
    let started = false;

    function draw() {
        ctx.fillStyle = '#111';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        ctx.fillStyle = '#ff4444';
        ctx.fillRect(food.x * 20, food.y * 20, 18, 18);
        
        ctx.fillStyle = '#00d4ff';
        snake.forEach(segment => {
            ctx.fillRect(segment.x * 20, segment.y * 20, 18, 18);
        });
    }

    function update() {
        if (dx === 0 && dy === 0) return;
        const head = {x: snake[0].x + dx, y: snake[0].y + dy};
        
        if (head.x < 0 || head.x >= 20 || head.y < 0 || head.y >= 15) {
            gameOver();
            return;
        }
        
        if (snake.some(s => s.x === head.x && s.y === head.y)) {
            gameOver();
            return;
        }
        
        snake.unshift(head);
        
        if (head.x === food.x && head.y === food.y) {
            score += 10;
            scoreEl.textContent = score;
            food = {x: Math.floor(Math.random() * 20), y: Math.floor(Math.random() * 15)};
        } else {
            snake.pop();
        }
    }

    function gameOver() {
        clearInterval(gameLoop);
        alert(`Game Over! Pontuação: ${score}`);
        snake = [{x: 10, y: 10}];
        dx = 0; dy = 0;
        score = 0;
        scoreEl.textContent = '0';
        started = false;
        draw();
    }

    canvas.addEventListener('click', () => {
        if (!started) {
            started = true;
            gameLoop = setInterval(() => {
                update();
                draw();
            }, 150);
        }
    });

    document.addEventListener('keydown', (e) => {
        if (!started) return;
        switch(e.key) {
            case 'ArrowUp': if (dy === 0) { dx = 0; dy = -1; } break;
            case 'ArrowDown': if (dy === 0) { dx = 0; dy = 1; } break;
            case 'ArrowLeft': if (dx === 0) { dx = -1; dy = 0; } break;
            case 'ArrowRight': if (dx === 0) { dx = 1; dy = 0; } break;
        }
    });

    draw();
}

// Context menu prevention on desktop
document.getElementById('desktop').addEventListener('contextmenu', (e) => {
    e.preventDefault();
});
