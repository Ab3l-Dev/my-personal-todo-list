const STORAGE_KEY = "my-personal-todo-list";
export const DEFAULT_LIST_ID = "tasks";

function normalizeTodo(todo) {
  return {
    id: todo.id,
    title: todo.title,
    completed: Boolean(todo.completed),
    important: Boolean(todo.important),
    listId: todo.listId ?? DEFAULT_LIST_ID,
    myDay: Boolean(todo.myDay),
    dueDate: todo.dueDate ?? "",
    notes: todo.notes ?? "",
  };
}

export function createTodoStore(storage = globalThis.localStorage) {
  function load() {
    try {
      const value = JSON.parse(storage?.getItem(STORAGE_KEY));
      return Array.isArray(value) ? value.map(normalizeTodo) : [];
    } catch {
      return [];
    }
  }

  function save(todos) {
    storage?.setItem(STORAGE_KEY, JSON.stringify(todos));
  }

  return {
    getTodos() {
      return load();
    },
    add(title, options = {}) {
      const trimmedTitle = title.trim();
      if (!trimmedTitle) return load();

      const todos = [
        ...load(),
        normalizeTodo({
          id: crypto.randomUUID(),
          title: trimmedTitle,
          completed: false,
          important: options.important,
          listId: options.listId ?? DEFAULT_LIST_ID,
          myDay: options.myDay,
          dueDate: options.dueDate,
          notes: options.notes,
        }),
      ];
      save(todos);
      return todos;
    },
    toggle(id) {
      const todos = load().map((todo) =>
        todo.id === id ? { ...todo, completed: !todo.completed } : todo,
      );
      save(todos);
      return todos;
    },
    update(id, changes) {
      const todos = load().map((todo) =>
        todo.id === id ? normalizeTodo({ ...todo, ...changes }) : todo,
      );
      save(todos);
      return todos;
    },
    remove(id) {
      const todos = load().filter((todo) => todo.id !== id);
      save(todos);
      return todos;
    },
    clearCompleted() {
      const todos = load().filter((todo) => !todo.completed);
      save(todos);
      return todos;
    },
  };
}
