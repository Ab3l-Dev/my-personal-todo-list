const STORAGE_KEY = "my-personal-todo-list";

export function createTodoStore(storage = globalThis.localStorage) {
  function load() {
    try {
      const value = JSON.parse(storage?.getItem(STORAGE_KEY));
      return Array.isArray(value) ? value : [];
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
    add(title) {
      const trimmedTitle = title.trim();
      if (!trimmedTitle) return load();

      const todos = [
        ...load(),
        { id: crypto.randomUUID(), title: trimmedTitle, completed: false },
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
