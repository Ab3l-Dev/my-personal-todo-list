function mapTask(task) {
  return {
    id: task.id,
    title: task.title,
    completed: task.completed,
    important: task.important,
    listId: task.list_id,
    myDay: task.my_day,
    dueDate: task.due_date ?? "",
    notes: task.notes,
  };
}

export function createTodoStore(api) {
  return {
    async getTodos() {
      return (await api.request("/api/tasks")).map(mapTask);
    },
    async getLists() {
      return (await api.request("/api/lists")).map((list) => ({
        id: list.id,
        name: list.name,
        color: list.color,
        isDefault: list.is_default,
      }));
    },
    async add(title, options = {}) {
      const task = await api.request("/api/tasks", {
        method: "POST",
        body: {
          title,
          listId: options.listId,
          important: Boolean(options.important),
          myDay: Boolean(options.myDay),
          dueDate: options.dueDate ?? "",
          notes: options.notes ?? "",
        },
      });
      return mapTask(task);
    },
    toggle(id, completed) {
      return this.update(id, { completed });
    },
    async update(id, changes) {
      const task = await api.request(`/api/tasks/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: changes,
      });
      return mapTask(task);
    },
    remove(id) {
      return api.request(`/api/tasks/${encodeURIComponent(id)}`, { method: "DELETE" });
    },
    async clearCompleted() {
      const todos = await this.getTodos();
      await Promise.all(todos.filter((todo) => todo.completed).map((todo) => this.remove(todo.id)));
    },
    async addList(name) {
      const list = await api.request("/api/lists", { method: "POST", body: { name } });
      return { id: list.id, name: list.name, color: list.color, isDefault: list.is_default };
    },
  };
}
