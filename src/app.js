import { createTodoStore, DEFAULT_LIST_ID } from "./todoStore.js";

const store = createTodoStore();
const viewTitles = {
  "my-day": "My Day",
  important: "Important",
  planned: "Planned",
  tasks: "Tasks",
};

const state = {
  view: "my-day",
  selectedTaskId: null,
  lists: loadLists(),
};

function loadLists() {
  try {
    const lists = JSON.parse(localStorage.getItem("todo-custom-lists"));
    return Array.isArray(lists) ? lists : [{ id: "tasks", name: "Tasks", color: "#8764b8" }];
  } catch {
    return [{ id: "tasks", name: "Tasks", color: "#8764b8" }];
  }
}

function saveLists() {
  localStorage.setItem("todo-custom-lists", JSON.stringify(state.lists));
}

function todayKey() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function currentTodos() {
  const todos = store.getTodos();
  if (viewTitles[state.view]) {
    if (state.view === "my-day") return todos.filter((todo) => todo.myDay);
    if (state.view === "important") return todos.filter((todo) => todo.important);
    if (state.view === "planned") return todos.filter((todo) => todo.dueDate);
    return todos.filter((todo) => todo.listId === DEFAULT_LIST_ID);
  }
  return todos.filter((todo) => todo.listId === state.view);
}

function listName(view) {
  if (viewTitles[view]) return viewTitles[view];
  return state.lists.find((list) => list.id === view)?.name ?? "Tasks";
}

function escapeHtml(value) {
  const element = document.createElement("span");
  element.textContent = value;
  return element.innerHTML;
}

function renderSidebarCounts() {
  const todos = store.getTodos();
  const counts = {
    "my-day": todos.filter((todo) => todo.myDay && !todo.completed).length,
    important: todos.filter((todo) => todo.important && !todo.completed).length,
    planned: todos.filter((todo) => todo.dueDate && !todo.completed).length,
    tasks: todos.filter((todo) => todo.listId === DEFAULT_LIST_ID && !todo.completed).length,
  };

  document.querySelectorAll("[data-count]").forEach((element) => {
    const count = counts[element.dataset.count];
    element.textContent = count ? String(count) : "";
  });
}

function renderCustomLists() {
  const container = document.querySelector("#custom-lists");
  container.replaceChildren();
  const todos = store.getTodos();

  state.lists
    .filter((list) => list.id !== DEFAULT_LIST_ID)
    .forEach((list) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `nav-item custom-list${state.view === list.id ? " active" : ""}`;
      button.dataset.view = list.id;
      button.innerHTML = `
        <span class="nav-icon list-icon" style="color:${list.color}">☰</span>
        <span>${escapeHtml(list.name)}</span>
        <span class="nav-count">${todos.filter((todo) => todo.listId === list.id && !todo.completed).length || ""}</span>
      `;
      button.addEventListener("click", () => {
        state.view = list.id;
        state.selectedTaskId = null;
        render();
      });
      container.append(button);
    });
}

function renderTaskRow(todo) {
  const item = document.createElement("li");
  item.className = `todo-item${todo.completed ? " completed" : ""}${state.selectedTaskId === todo.id ? " selected" : ""}`;
  item.dataset.taskId = todo.id;

  item.innerHTML = `
    <button class="task-checkbox${todo.completed ? " checked" : ""}" type="button" aria-label="${todo.completed ? "Mark active" : "Mark complete"}"></button>
    <button class="task-content" type="button">
      <span class="task-title">${escapeHtml(todo.title)}</span>
      ${todo.listId && !viewTitles[state.view] ? "" : `<span class="task-list-name">${escapeHtml(listName(todo.listId))}</span>`}
      ${todo.dueDate ? `<span class="task-meta">◷ ${escapeHtml(todo.dueDate)}</span>` : ""}
    </button>
    <button class="task-star${todo.important ? " active" : ""}" type="button" aria-label="${todo.important ? "Remove importance" : "Mark important"}">${todo.important ? "★" : "☆"}</button>
  `;

  item.querySelector(".task-checkbox").addEventListener("click", () => {
    store.toggle(todo.id);
    render();
  });
  item.querySelector(".task-content").addEventListener("click", () => {
    state.selectedTaskId = todo.id;
    render();
  });
  item.querySelector(".task-star").addEventListener("click", () => {
    store.update(todo.id, { important: !todo.important });
    render();
  });
  return item;
}

function renderCompleted(todos) {
  const completed = todos.filter((todo) => todo.completed);
  if (!completed.length) return;

  const heading = document.createElement("button");
  heading.type = "button";
  heading.className = "completed-heading";
  heading.innerHTML = `<span>⌄</span> Completed <span class="completed-count">${completed.length}</span>`;
  document.querySelector("#todo-list").append(heading);

  completed.forEach((todo) => {
    document.querySelector("#todo-list").append(renderTaskRow(todo));
  });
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
  const active = todos.filter((todo) => !todo.completed);

  active.forEach((todo) => list.append(renderTaskRow(todo)));
  renderCompleted(todos);
  renderSidebarCounts();
  renderCustomLists();
  renderDetails();
}

function renderDetails() {
  const pane = document.querySelector("#detail-pane");
  const todo = store.getTodos().find((item) => item.id === state.selectedTaskId);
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
    store.toggle(todo.id);
    render();
  });
  content.querySelector("#detail-star").addEventListener("click", () => {
    store.update(todo.id, { important: !todo.important });
    render();
  });
  content.querySelector("#detail-title").addEventListener("change", (event) => {
    store.update(todo.id, { title: event.target.value.trim() || todo.title });
    render();
  });
  content.querySelector("#detail-due").addEventListener("change", (event) => {
    store.update(todo.id, { dueDate: event.target.value });
    render();
  });
  content.querySelector("#detail-my-day").addEventListener("click", () => {
    store.update(todo.id, { myDay: !todo.myDay });
    render();
  });
  content.querySelector("#detail-notes").addEventListener("change", (event) => {
    store.update(todo.id, { notes: event.target.value });
  });
  content.querySelector("#detail-delete").addEventListener("click", () => {
    store.remove(todo.id);
    state.selectedTaskId = null;
    render();
  });
}

document.querySelector("#todo-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = document.querySelector("#todo-input");
  const options = { listId: viewTitles[state.view] ? DEFAULT_LIST_ID : state.view };
  if (state.view === "my-day") options.myDay = true;
  if (state.view === "planned") options.dueDate = todayKey();
  store.add(input.value, options);
  input.value = "";
  render();
});

document.querySelector("#new-list-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = document.querySelector("#new-list-input");
  const name = input.value.trim();
  if (!name) return;
  const id = `list-${crypto.randomUUID()}`;
  state.lists.push({ id, name, color: "#0078d4" });
  saveLists();
  input.value = "";
  state.view = id;
  render();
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

render();
