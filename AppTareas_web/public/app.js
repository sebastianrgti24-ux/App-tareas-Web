/*!
 * app.js
 * Lógica principal de la AppTareas (demo)
 * Se ha eliminado la dependencia de los archivos de seguridad/auditoría faltantes.
 */

(function () {
  'use strict';

  /* -----------------------
     CONFIG
  ----------------------- */
  const TASKS_STORAGE_KEY = 'st_tasks_demo'; // demo tasks
  const SESSION_STORAGE_KEY = 'st_session_demo'; // demo session (username)
  const DEFAULT_PAGE_SIZE = 50;

  /* -----------------------
     HELPERS
  ----------------------- */

  function _nowIso() {
    return new Date().toISOString();
  }

    // Función de log de auditoría simplificada (sólo a consola)
  function _logAudit(level, message, meta) {
    // console.log('AUDIT', level, message, meta || {});
  }

  // Escapa/insert safe text en nodos (solo fallback básico)
  function _safeText(text) {
    if (text === null || text === undefined) return '';
    return String(text);
  }

  // Leer tareas desde storage
  function loadTasks() {
    try {
      const raw = localStorage.getItem(TASKS_STORAGE_KEY) || '[]';
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed;
    } catch (e) {
      console.warn('app: fallo parse tasks', e);
      return [];
    }
  }

  // Guardar tareas en storage
  function saveTasks(tasks) {
    try {
      localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks || []));
    } catch (e) {
      console.warn('app: fallo save tasks', e);
    }
  }

  // Obtener sesión demo (username) o null
  function getSessionUser() {
    try {
      return localStorage.getItem(SESSION_STORAGE_KEY) || null;
    } catch (e) {
      return null;
    }
  }

  function setSessionUser(username) {
    try {
      if (username) {
        localStorage.setItem(SESSION_STORAGE_KEY, String(username));
        _logAudit('info', 'session_set', { username: String(username) });
      } else {
        localStorage.removeItem(SESSION_STORAGE_KEY);
        _logAudit('info', 'session_cleared');
      }
    } catch (e) {
      console.warn('app: fallo setSessionUser', e);
    }
  }

  /* -----------------------
     RENDER
  ----------------------- */

  // Render lista compacta de tareas en consola y (si existe) en DOM simple.
  function renderTasks() {
    const tasks = loadTasks();
    // if there is a UI container, show a simple list; otherwise log
    try {
      // reuse a container if exists, else create a lightweight overlay list
      let listEl = document.getElementById('app-tasks-list');
      if (!listEl) {
        listEl = document.createElement('div');
        listEl.id = 'app-tasks-list';
        listEl.style.marginTop = '10px';
        const parent = document.getElementById('task-card') || document.body;
        parent.appendChild(listEl);
      }
      // Clear
      listEl.innerHTML = ''; // safe: we only insert text nodes below
      if (!tasks || tasks.length === 0) {
        const p = document.createElement('div');
        p.textContent = 'No hay tareas.';
        p.style.color = '#555';
        listEl.appendChild(p);
        return;
      }

      const ul = document.createElement('ul');
      ul.style.paddingLeft = '18px';
      for (let i = 0; i < tasks.length; i++) {
        const t = tasks[i];
        const li = document.createElement('li');
        // title (safe)
        const titleSpan = document.createElement('strong');
        titleSpan.textContent = _safeText(t.title || '(sin título)');
        li.appendChild(titleSpan);

        // meta (date)
        if (t.dueDate) {
          const d = document.createElement('span');
          d.style.marginLeft = '8px';
          d.style.fontSize = '12px';
          d.style.color = '#666';
          d.textContent = '(' + _safeText(String(t.dueDate).slice(0, 10)) + ')';
          li.appendChild(d);
        }

        // description
        if (t.description) {
          const br = document.createElement('div');
          br.style.fontSize = '13px';
          br.style.color = '#333';
          br.textContent = _safeText(t.description);
          li.appendChild(br);
        }

        // actions: delete
        const aDel = document.createElement('button');
        aDel.textContent = 'Eliminar';
        aDel.style.marginLeft = '12px';
        aDel.style.padding = '4px 8px';
        aDel.style.fontSize = '12px';
        aDel.addEventListener('click', (function (taskId) {
          return function () {
            if (!confirm('Eliminar tarea?')) return;
            deleteTask(taskId);
          };
        })(t.id));
        li.appendChild(aDel);

        ul.appendChild(li);
      }
      listEl.appendChild(ul);

    } catch (e) {
      console.log('Tareas (fallback):', loadTasks());
    }
  }

  /* -----------------------
     CRUD tareas (demo)
  ----------------------- */

  // 🚨 FUNCIÓN MODIFICADA: Ahora usa FETCH y sanitización básica
  async function createTask(payload) { 
    try {
      // Sanitización básica (usamos solo el fallback)
      payload = {
        title: String(payload.title || '').slice(0, 100),
        description: String(payload.description || '').slice(0, 1000),
        dueDate: payload.dueDate ? String(payload.dueDate) : null
      };
      
      // Validaciones mínimas de la demo
      if (payload.title.length === 0) {
          _logAudit('warning', 'task_create_validation_failed', { errors: ['El título no puede estar vacío'] });
          return { ok: false, errors: ['El título no puede estar vacío'] };
      }

      // 2. LLAMADA ASÍNCRONA AL BACKEND
      const bodyPayload = { 
          titulo: payload.title, 
          descripcion: payload.description, 
          fecha: payload.dueDate 
      };
      
      const resp = await fetch("/tareas", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(bodyPayload)
      });
      
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        _logAudit('error', 'task_create_backend_failed', { status: resp.status, backend_error: err }); 
        return { ok: false, error: 'Error del servidor: ' + resp.status };
      }
      
      // La tarea devuelta por el servidor (debe incluir el ID y fecha de creación)
      const task = await resp.json(); 
      
      // 3. Actualizar estado local (para que renderTasks pueda dibujar la nueva tarea)
      const tasks = loadTasks();
      tasks.push(task);
      saveTasks(tasks); 
      
      // 4. Registro de auditoría y Renderizado
      _logAudit('info', 'task_created', { id: task.id, title: task.title });
      renderTasks();
      return { ok: true, task };
      
    } catch (e) {
      _logAudit('error', 'task_create_error', { error: String(e) });
      return { ok: false, error: String(e) };
    }
  }

  function deleteTask(taskId) {
    try {
      let tasks = loadTasks();
      const before = tasks.length;
      tasks = tasks.filter(t => t.id !== taskId);
      if (tasks.length === before) return { ok: false, reason: 'not_found' };
      saveTasks(tasks);
      _logAudit('info', 'task_deleted', { id: taskId });
      renderTasks();
      return { ok: true };
    } catch (e) {
      _logAudit('error', 'task_delete_error', { error: String(e) });
      return { ok: false, error: String(e) };
    }
  }

  /* -----------------------
     AUTH demo (login flow)
  ----------------------- */

  // Intenta iniciar sesión (demo): solo lógica básica sin monitor de fallos
  function handleLoginDemo(username, password) {
    // normalize
    username = String(username || 'demo').trim().toLowerCase();
    password = String(password || '');

    try {
      // Demo credential: password === '1234'
      const success = password === '1234';

      if (success) {
        setSessionUser(username);
        _logAudit('info', 'user_login_success', { username });
        return { ok: true };
      } else {
        _logAudit('warning', 'user_login_failed_no_monitor', { username });
        return { ok: false };
      }
    } catch (e) {
      _logAudit('error', 'login_flow_error', { error: String(e) });
      return { ok: false, error: String(e) };
    }
  }

  function handleLogout() {
    try {
      const user = getSessionUser();
      setSessionUser(null);
      _logAudit('info', 'user_logged_out', { username: user });
    } catch (e) {
      console.warn('app: logout error', e);
    }
  }

  /* -----------------------
     BOOT / LISTENERS
  ----------------------- */

  function setupEventBindings() {
    // Login bindings (if elements exist)
    const btnLogin = document.getElementById('btn-login');
    const loginMsg = document.getElementById('login-msg');
    const inputUser = document.getElementById('login-username');
    const inputPass = document.getElementById('login-password');

    if (btnLogin && inputUser && inputPass) {
      btnLogin.addEventListener('click', function () {
        const username = (inputUser.value || 'demo').trim();
        const password = inputPass.value || '';
        const res = handleLoginDemo(username, password);
        if (res.ok) {
          if (loginMsg) {
            loginMsg.style.color = 'green';
            loginMsg.textContent = 'Login exitoso (demo).';
          }
        } else {
          if (loginMsg) {
            loginMsg.style.color = '#b00';
            loginMsg.textContent = 'Credenciales incorrectas.';
          }
        }
      });
    }

    // Create task binding 🚨 MODIFICADO PARA USAR ASYNC/AWAIT
    const btnCreate = document.getElementById('btn-create-task');
    const taskMsg = document.getElementById('task-msg');
    if (btnCreate) {
      btnCreate.addEventListener('click', async function () { 
        const payload = {
          title: (document.getElementById('task-title') || {}).value,
          description: (document.getElementById('task-desc') || {}).value,
          dueDate: (document.getElementById('task-due') || {}).value
        };
        const res = await createTask(payload); 
        
        if (!res.ok) {
          if (taskMsg) {
            taskMsg.style.color = '#b00';
            taskMsg.textContent = (res.errors && res.errors.join('; ')) || res.error || 'Error al crear tarea.';
          }
        } else {
          if (taskMsg) {
            taskMsg.style.color = 'green';
            taskMsg.textContent = 'Tarea creada exitosamente en el servidor.';
          }
          // optionally clear inputs
          try {
            (document.getElementById('task-title') || {}).value = '';
            (document.getElementById('task-desc') || {}).value = '';
            (document.getElementById('task-due') || {}).value = '';
          } catch (e) { /* ignore */ }
        }
      });
    }

    // Export audit to console (eliminadas las referencias a la API de auditoría)
    const btnShow = document.getElementById('btn-show-audit');
    if (btnShow) {
      btnShow.addEventListener('click', function () {
        alert('API de auditoría no disponible (archivos faltantes).');
      });
    }

    const btnClear = document.getElementById('btn-clear-audit');
    if (btnClear) {
      btnClear.addEventListener('click', function () {
        alert('API de auditoría no disponible (archivos faltantes).');
      });
    }
  }

  function init() {
    try {
      // Render tasks on load
      renderTasks();

      // Eliminadas las llamadas a owasp_applyCSP y owasp_enforceNoInlineHandlers
      
      // Setup event bindings
      setupEventBindings();

      // Audit startup
      _logAudit('info', 'app_started', { ts: _nowIso() });

    } catch (e) {
      console.error('app init error', e);
      _logAudit('error', 'app_init_error', { error: String(e) });
    }
  }

  // Auto init when DOM is ready
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    setTimeout(init, 10);
  } else {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  }

  // Expose some functions for debugging / integration
  window.appTasks = {
    loadTasks,
    saveTasks,
    renderTasks,
    createTask,
    deleteTask,
    handleLoginDemo,
    handleLogout,
    getSessionUser
  };

})(); // end IIFE