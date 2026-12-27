import { createTodoStore } from "./todoStore.js";

const store = createTodoStore();
const form = document.querySelector("#todo-form");
const input = document.querySelector("#todo-input");
const list = document.querySelector("#todo-list");
const count = document.querySelector("#todo-count");
const clearCompleted = document.querySelector("#clear-completed");

function render() {
  const todos = store.getTodos();
  const remaining = todos.filter((todo) => !todo.completed).length;

  count.textContent = `${remaining} ${remaining === 1 ? "task" : "tasks"}`;
  list.replaceChildren();

  for (const todo of todos) {
    const item = document.createElement("li");
    item.className = "todo-item";
    if (todo.completed) item.classList.add("completed");

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = todo.completed;
    checkbox.setAttribute("aria-label", `Mark ${todo.title} as ${todo.completed ? "active" : "complete"}`);
    checkbox.addEventListener("change", () => {
      store.toggle(todo.id);
      render();
    });

    const title = document.createElement("span");
    title.textContent = todo.title;

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-button";
    remove.setAttribute("aria-label", `Delete ${todo.title}`);
    remove.textContent = "×";
    remove.addEventListener("click", () => {
      store.remove(todo.id);
      render();
    });

    item.append(checkbox, title, remove);
    list.append(item);
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  store.add(input.value);
  input.value = "";
  input.focus();
  render();
});

clearCompleted.addEventListener("click", () => {
  store.clearCompleted();
  render();
});

render();
