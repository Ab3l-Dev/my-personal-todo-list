import { api } from "./api.js";
import { createTodoStore } from "./todoStore.js";

const store = createTodoStore(api);
const viewTitles = {
  "my-day": "My Day",
  important: "Important",
  planned: "Planned",
  tasks: "Tasks",
};

const state = {
  view: "my-day",
  selectedTaskId: null,
  lists: [],
  todos: [],
  authMode: "login",
};

function defaultList() {
  return state.lists.find((list) => list.isDefault);
}

function currentTodos() {
  if (state.view === "my-day") return state.todos.filter((todo) => todo.myDay);
  if (state.view === "important") return state.todos.filter((todo) => todo.important);
  if (state.view === "planned") return state.todos.filter((todo) => todo.dueDate);
  const listId = state.view === "tasks" ? defaultList()?.id : state.view;
  return state.todos.filter((todo) => todo.listId === listId);
}

function listName(view) {
  if (viewTitles[view]) return viewTitles[view];
  return state.lists.find((list) => list.id === view)?.name ?? "Tasks";
}

function escapeHtml(value) {
  const element = document.createElement("span");
  element.textContent = value;
  return element.innerHTML.replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function showAppMessage(message = "") {
  const element = document.querySelector("#app-message");
  element.textContent = message;
  element.hidden = !message;
}

function showAuth(message = "") {
  document.querySelector("#auth-gate").hidden = false;
  document.querySelector("#auth-message").textContent = message;
  document.querySelector("#sign-out").hidden = true;
}

function hideAuth() {
  document.querySelector("#auth-gate").hidden = true;
  document.querySelector("#auth-message").textContent = "";
  document.querySelector("#sign-out").hidden = false;
}

function renderSidebarCounts() {
  const todos = state.todos;
  const counts = {
    "my-day": todos.filter((todo) => todo.myDay && !todo.completed).length,
    important: todos.filter((todo) => todo.important && !todo.completed).length,
    planned: todos.filter((todo) => todo.dueDate && !todo.completed).length,
    tasks: todos.filter((todo) => todo.listId === defaultList()?.id && !todo.completed).length,
  };

  document.querySelectorAll("[data-count]").forEach((element) => {
    const count = counts[element.dataset.count];
    element.textContent = count ? String(count) : "";
  });
}

function renderCustomLists() {
  const container = document.querySelector("#custom-lists");
  container.replaceChildren();
  const todos = state.todos;

  state.lists.filter((list) => !list.isDefault).forEach((list) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `nav-item custom-list${state.view === list.id ? " active" : ""}`;
    button.dataset.view = list.id;
    button.innerHTML = `
      <span class="nav-icon list-icon">☰</span>
      <span>${escapeHtml(list.name)}</span>
      <span class="nav-count">${todos.filter((todo) => todo.listId === list.id && !todo.completed).length || ""}</span>
    `;
    button.addEventListener("click", () => {
      state.view = list.id;
      state.selectedTaskId = null;
      refreshView();
    });
    container.append(button);
  });
}

function renderTaskRow(todo) {
  const item = document.createElement("li");
  item.className = `todo-item${todo.completed ? " completed" : ""}${state.selectedTaskId === todo.id ? " selected" : ""}`;
  item.dataset.taskId = todo.id;
  const showListName = ["my-day", "important", "planned"].includes(state.view);

  item.innerHTML = `
    <button class="task-checkbox${todo.completed ? " checked" : ""}" type="button" aria-label="${todo.completed ? "Mark active" : "Mark complete"}"></button>
    <button class="task-content" type="button">
      <span class="task-title">${escapeHtml(todo.title)}</span>
      ${showListName ? `<span class="task-list-name">${escapeHtml(listName(todo.listId))}</span>` : ""}
      ${todo.dueDate ? `<span class="task-meta">◷ ${escapeHtml(todo.dueDate)}</span>` : ""}
    </button>
    <button class="task-star${todo.important ? " active" : ""}" type="button" aria-label="${todo.important ? "Remove importance" : "Mark important"}">${todo.important ? "★" : "☆"}</button>
  `;

  item.querySelector(".task-checkbox").addEventListener("click", () => {
    perform(() => store.toggle(todo.id, !todo.completed));
  });
  item.querySelector(".task-content").addEventListener("click", () => {
    state.selectedTaskId = todo.id;
    render();
  });
  item.querySelector(".task-star").addEventListener("click", () => {
    perform(() => store.update(todo.id, { important: !todo.important }));
  });
  return item;
}

function renderCompleted(todos) {
  const completed = todos.filter((todo) => todo.completed);
  if (!completed.length) return;

  const heading = document.createElement("li");
  heading.className = "completed-heading";
  heading.innerHTML = `<span>✓</span> Completed <span class="completed-count">${completed.length}</span>`;
  document.querySelector("#todo-list").append(heading);
  completed.forEach((todo) => document.querySelector("#todo-list").append(renderTaskRow(todo)));
}

function render() {
  document.querySelector("#view-title").textContent = listName(state.view);
  const date = new Date();
  document.querySelector("#view-date").textContent =
    state.view === "my-day"
      ? date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })
      : "";

  document.querySelectorAll(".nav-item").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === state.view);
  });

  const list = document.querySelector("#todo-list");
  list.replaceChildren();
  const todos = currentTodos();
  todos.filter((todo) => !todo.completed).forEach((todo) => list.append(renderTaskRow(todo)));
  renderCompleted(todos);
  renderSidebarCounts();
  renderCustomLists();
  renderDetails();
}

function renderDetails() {
  const pane = document.querySelector("#detail-pane");
  const todo = state.todos.find((item) => item.id === state.selectedTaskId);
  pane.hidden = !todo;
  document.querySelector(".main-view").classList.toggle("with-detail", Boolean(todo));
  if (!todo) return;

  const content = document.querySelector("#detail-content");
  content.innerHTML = `
    <div class="detail-task">
      <button class="task-checkbox${todo.completed ? " checked" : ""}" id="detail-checkbox" type="button" aria-label="Toggle complete"></button>
      <input id="detail-title" class="detail-title" value="${escapeHtml(todo.title)}" maxlength="120" />
      <button class="task-star detail-star${todo.important ? " active" : ""}" id="detail-star" type="button" aria-label="Toggle importance">${todo.important ? "★" : "☆"}</button>
    </div>
    <div class="detail-card">
      <label class="detail-field">
        <span>Due date</span>
        <input id="detail-due" type="date" value="${todo.dueDate}" />
      </label>
      <button class="detail-field text-field" id="detail-my-day" type="button">
        <span>${todo.myDay ? "☀ Added to My Day" : "☀ Add to My Day"}</span>
      </button>
    </div>
    <div class="detail-card">
      <label class="detail-notes">
        <span>Notes</span>
        <textarea id="detail-notes" placeholder="Add notes">${escapeHtml(todo.notes)}</textarea>
      </label>
    </div>
    <button class="detail-delete" id="detail-delete" type="button">Delete task</button>
  `;

  content.querySelector("#detail-checkbox").addEventListener("click", () => {
    perform(() => store.toggle(todo.id, !todo.completed));
  });
  content.querySelector("#detail-star").addEventListener("click", () => {
    perform(() => store.update(todo.id, { important: !todo.important }));
  });
  content.querySelector("#detail-title").addEventListener("change", (event) => {
    const title = event.target.value.trim();
    if (title) perform(() => store.update(todo.id, { title }));
  });
  content.querySelector("#detail-due").addEventListener("change", (event) => {
    perform(() => store.update(todo.id, { dueDate: event.target.value }));
  });
  content.querySelector("#detail-my-day").addEventListener("click", () => {
    perform(() => store.update(todo.id, { myDay: !todo.myDay }));
  });
  content.querySelector("#detail-notes").addEventListener("change", (event) => {
    perform(() => store.update(todo.id, { notes: event.target.value }));
  });
  content.querySelector("#detail-delete").addEventListener("click", () => {
    perform(async () => {
      await store.remove(todo.id);
      state.selectedTaskId = null;
    });
  });
}

async function refreshView() {
  try {
    const [lists, todos] = await Promise.all([store.getLists(), store.getTodos()]);
    state.lists = lists;
    state.todos = todos;
    render();
    showAppMessage();
  } catch (error) {
    if (error.status === 401) showAuth(error.message);
    else showAppMessage(error.message);
  }
}

async function perform(action) {
  showAppMessage();
  try {
    await action();
    await refreshView();
  } catch (error) {
    if (error.status === 401) showAuth(error.message);
    else showAppMessage(error.message);
  }
}

document.querySelector("#todo-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const input = document.querySelector("#todo-input");
  const smartView = ["my-day", "important", "planned"].includes(state.view);
  const targetList = state.view === "tasks" || smartView ? defaultList()?.id : state.view;
  if (!targetList) {
    showAppMessage("Your default Tasks list is not available yet.");
    return;
  }
  const options = { listId: targetList };
  if (state.view === "my-day") options.myDay = true;
  if (state.view === "important") options.important = true;
  if (state.view === "planned") options.dueDate = todayKey();
  await perform(() => store.add(input.value, options));
  input.value = "";
  input.focus();
});

function todayKey() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

document.querySelector("#new-list-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = document.querySelector("#new-list-input");
  const name = input.value.trim();
  if (!name) return;
  perform(async () => {
    const list = await store.addList(name);
    state.view = list.id;
    input.value = "";
  });
});

document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => {
    state.view = button.dataset.view;
    state.selectedTaskId = null;
    render();
  });
});

document.querySelector("#detail-close").addEventListener("click", () => {
  state.selectedTaskId = null;
  render();
});

document.querySelector("#auth-switch").addEventListener("click", () => {
  state.authMode = state.authMode === "login" ? "signup" : "login";
  updateAuthMode();
});

function updateAuthMode() {
  const signup = state.authMode === "signup";
  document.querySelector("#auth-title").textContent = signup ? "Create your account" : "Welcome back";
  document.querySelector("#auth-description").textContent = signup
    ? "Create an account to keep your tasks safely synced."
    : "Sign in to access your synced tasks.";
  document.querySelector("#auth-submit").textContent = signup ? "Create account" : "Sign in";
  document.querySelector("#auth-switch").textContent = signup
    ? "Already have an account? Sign in"
    : "Create an account";
  document.querySelector("#auth-password").autocomplete = signup ? "new-password" : "current-password";
  document.querySelector("#auth-message").textContent = "";
}

document.querySelector("#auth-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = document.querySelector("#auth-email").value.trim();
  const password = document.querySelector("#auth-password").value;
  const message = document.querySelector("#auth-message");
  const submit = document.querySelector("#auth-submit");
  submit.disabled = true;
  message.textContent = "Connecting securely…";
  try {
    const result = state.authMode === "signup"
      ? await api.signUp(email, password)
      : await api.signIn(email, password);
    if (!api.hasSession) {
      message.textContent = "Check your email to confirm your account, then sign in.";
      return;
    }
    await api.getUser();
    hideAuth();
    await refreshView();
  } catch (error) {
    message.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});

document.querySelector("#sign-out").addEventListener("click", async () => {
  try {
    await api.signOut();
  } catch (error) {
    showAppMessage(error.message);
  }
  state.todos = [];
  state.lists = [];
  state.selectedTaskId = null;
  showAuth();
});

window.addEventListener("todo-auth-expired", () => {
  showAuth("Your session has expired. Please sign in again.");
});

async function initialize() {
  if (!api.hasSession) {
    showAuth();
    return;
  }
  try {
    await api.getUser();
    hideAuth();
    await refreshView();
  } catch (error) {
    api.clearSession();
    showAuth("Please sign in to continue.");
  }
}

updateAuthMode();
initialize();
