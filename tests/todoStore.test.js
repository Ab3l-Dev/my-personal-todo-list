import assert from "node:assert/strict";
import test from "node:test";
import { createTodoStore } from "../src/todoStore.js";

function createMemoryStorage(initial = []) {
  const values = new Map([["my-personal-todo-list", JSON.stringify(initial)]]);
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };
}

test("adds and toggles todos", () => {
  const store = createTodoStore(createMemoryStorage());
  const todos = store.add("Write project structure");

  assert.equal(todos.length, 1);
  assert.equal(todos[0].title, "Write project structure");
  assert.equal(todos[0].completed, false);

  const toggled = store.toggle(todos[0].id);
  assert.equal(toggled[0].completed, true);
});

test("does not add blank titles", () => {
  const store = createTodoStore(createMemoryStorage());
  assert.deepEqual(store.add("   "), []);
});

test("removes completed todos", () => {
  const storage = createMemoryStorage([
    { id: "1", title: "Active", completed: false },
    { id: "2", title: "Done", completed: true },
  ]);
  const store = createTodoStore(storage);

  assert.deepEqual(store.clearCompleted().map((todo) => todo.id), ["1"]);
});
