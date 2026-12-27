import assert from "node:assert/strict";
import test from "node:test";
import { createTodoStore } from "../src/todoStore.js";

function createApi(responses = {}) {
  const calls = [];
  return {
    calls,
    async request(path, options) {
      calls.push({ path, options });
      const result = responses[path];
      return typeof result === "function" ? result(options) : result;
    },
  };
}

test("maps database task fields into the app model", async () => {
  const api = createApi({
    "/api/tasks": [{
      id: "task-1",
      title: "Plan the week",
      completed: false,
      important: true,
      list_id: "list-1",
      my_day: true,
      due_date: "2026-12-28",
      notes: "Review priorities",
    }],
  });
  const store = createTodoStore(api);

  assert.deepEqual(await store.getTodos(), [{
    id: "task-1",
    title: "Plan the week",
    completed: false,
    important: true,
    listId: "list-1",
    myDay: true,
    dueDate: "2026-12-28",
    notes: "Review priorities",
  }]);
});

test("writes new tasks through the API using database-safe field names", async () => {
  const api = createApi({
    "/api/tasks": (options) => ({
      id: "task-2",
      title: options.body.title,
      list_id: options.body.listId,
      completed: false,
      important: options.body.important,
      my_day: options.body.myDay,
      due_date: options.body.dueDate,
      notes: options.body.notes,
    }),
  });
  const store = createTodoStore(api);

  await store.add("Prepare demo", { listId: "list-1", myDay: true });

  assert.deepEqual(api.calls[0], {
    path: "/api/tasks",
    options: {
      method: "POST",
      body: {
        title: "Prepare demo",
        listId: "list-1",
        important: false,
        myDay: true,
        dueDate: "",
        notes: "",
      },
    },
  });
});

test("adds and maps task lists through the API", async () => {
  const api = createApi({
    "/api/lists": { id: "list-3", name: "Personal", color: "#0078d4", is_default: false },
  });
  const store = createTodoStore(api);

  assert.deepEqual(await store.addList("Personal"), {
    id: "list-3",
    name: "Personal",
    color: "#0078d4",
    isDefault: false,
  });
  assert.deepEqual(api.calls[0], {
    path: "/api/lists",
    options: { method: "POST", body: { name: "Personal" } },
  });
});
