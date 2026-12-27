import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";

const root = process.cwd();
const port = Number(process.env.PORT ?? 4173);
const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, "");
const supabaseKey = process.env.SUPABASE_ANON_KEY;
const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};

function sendJson(response, status, data) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(JSON.stringify(data));
}

async function readJson(request) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 1024 * 1024) {
      const error = new Error("Request body is too large.");
      error.status = 413;
      throw error;
    }
  }

  try {
    return JSON.parse(body || "{}");
  } catch {
    const error = new Error("Request body must be valid JSON.");
    error.status = 400;
    throw error;
  }
}

function requestToken(request) {
  const authorization = request.headers.authorization ?? "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    const error = new Error("Sign in to continue.");
    error.status = 401;
    throw error;
  }
  return match[1];
}

async function supabaseRequest(path, { method = "GET", body, token } = {}) {
  if (!supabaseUrl || !supabaseKey) {
    const error = new Error("Supabase is not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY.");
    error.status = 503;
    throw error;
  }

  const headers = {
    apikey: supabaseKey,
    "Content-Type": "application/json",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (method !== "GET" && method !== "HEAD") headers.Prefer = "return=representation";

  const result = await fetch(`${supabaseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await result.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text || "Unexpected response from Supabase." };
  }

  if (!result.ok) {
    const error = new Error(data.message ?? data.msg ?? "Supabase request failed.");
    error.status = result.status;
    throw error;
  }
  return data;
}

async function authenticatedUser(request) {
  const token = requestToken(request);
  const user = await supabaseRequest("/auth/v1/user", { token });
  return { token, user };
}

function taskPayload(body) {
  if (typeof body.title !== "string" || !body.title.trim() || body.title.length > 120) {
    const error = new Error("Task title must be between 1 and 120 characters.");
    error.status = 400;
    throw error;
  }
  if (typeof body.listId !== "string") {
    const error = new Error("A task list is required.");
    error.status = 400;
    throw error;
  }
  for (const field of ["completed", "important", "myDay"]) {
    if (body[field] !== undefined && typeof body[field] !== "boolean") {
      const error = new Error(`${field} must be a boolean.`);
      error.status = 400;
      throw error;
    }
  }
  const dueDate = body.dueDate ?? "";
  if (typeof dueDate !== "string" || (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate))) {
    const error = new Error("Due date must use YYYY-MM-DD format.");
    error.status = 400;
    throw error;
  }
  if (body.notes !== undefined && typeof body.notes !== "string") {
    const error = new Error("Task notes must be text.");
    error.status = 400;
    throw error;
  }
  return {
    title: body.title.trim(),
    list_id: body.listId,
    completed: Boolean(body.completed),
    important: Boolean(body.important),
    my_day: Boolean(body.myDay),
    due_date: dueDate || null,
    notes: typeof body.notes === "string" ? body.notes : "",
  };
}

function taskChanges(body) {
  const fields = {
    title: "title",
    completed: "completed",
    important: "important",
    myDay: "my_day",
    dueDate: "due_date",
    notes: "notes",
    listId: "list_id",
  };
  const changes = {};
  for (const [key, value] of Object.entries(body)) {
    const column = fields[key];
    if (!column) continue;
    if (key === "title" && (typeof value !== "string" || !value.trim() || value.length > 120)) {
      const error = new Error("Task title must be between 1 and 120 characters.");
      error.status = 400;
      throw error;
    }
    if (["completed", "important", "myDay"].includes(key) && typeof value !== "boolean") {
      const error = new Error(`${key} must be a boolean.`);
      error.status = 400;
      throw error;
    }
    if (key === "dueDate" && value !== null && value !== "" &&
        (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))) {
      const error = new Error("Due date must use YYYY-MM-DD format.");
      error.status = 400;
      throw error;
    }
    if (key === "notes" && typeof value !== "string") {
      const error = new Error("Task notes must be text.");
      error.status = 400;
      throw error;
    }
    changes[column] = key === "title" ? value.trim() : key === "dueDate" && value === "" ? null : value;
  }
  if (!Object.keys(changes).length) {
    const error = new Error("Provide at least one task field to update.");
    error.status = 400;
    throw error;
  }
  return changes;
}

async function handleApi(request, response, url) {
  const path = url.pathname;
  const method = request.method;

  if (path === "/api/auth/signup" && method === "POST") {
    const body = await readJson(request);
    const data = await supabaseRequest("/auth/v1/signup", { method: "POST", body });
    sendJson(response, 200, data);
    return;
  }
  if (path === "/api/auth/login" && method === "POST") {
    const body = await readJson(request);
    const data = await supabaseRequest("/auth/v1/token?grant_type=password", { method: "POST", body });
    sendJson(response, 200, data);
    return;
  }
  if (path === "/api/auth/refresh" && method === "POST") {
    const body = await readJson(request);
    if (typeof body.refresh_token !== "string") {
      const error = new Error("A refresh token is required.");
      error.status = 400;
      throw error;
    }
    const data = await supabaseRequest("/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      body: { refresh_token: body.refresh_token },
    });
    sendJson(response, 200, data);
    return;
  }
  if (path === "/api/auth/user" && method === "GET") {
    const { user } = await authenticatedUser(request);
    sendJson(response, 200, user);
    return;
  }
  if (path === "/api/auth/logout" && method === "POST") {
    const { token } = await authenticatedUser(request);
    await supabaseRequest("/auth/v1/logout", { method: "POST", token });
    response.writeHead(204).end();
    return;
  }

  const { token, user } = await authenticatedUser(request);
  if (path === "/api/tasks" && method === "GET") {
    const tasks = await supabaseRequest(
      "/rest/v1/tasks?select=id,title,completed,important,list_id,my_day,due_date,notes,created_at&order=created_at.asc",
      { token },
    );
    sendJson(response, 200, tasks);
    return;
  }
  if (path === "/api/tasks" && method === "POST") {
    const body = await readJson(request);
    const task = taskPayload(body);
    task.user_id = user.id;
    const tasks = await supabaseRequest("/rest/v1/tasks", { method: "POST", body: task, token });
    sendJson(response, 201, tasks[0]);
    return;
  }
  const taskMatch = path.match(/^\/api\/tasks\/([0-9a-f-]+)$/i);
  if (taskMatch && method === "PATCH") {
    const changes = taskChanges(await readJson(request));
    const tasks = await supabaseRequest(
      `/rest/v1/tasks?id=eq.${encodeURIComponent(taskMatch[1])}`,
      { method: "PATCH", body: changes, token },
    );
    if (!tasks.length) {
      sendJson(response, 404, { message: "Task not found." });
      return;
    }
    sendJson(response, 200, tasks[0]);
    return;
  }
  if (taskMatch && method === "DELETE") {
    await supabaseRequest(`/rest/v1/tasks?id=eq.${encodeURIComponent(taskMatch[1])}`, {
      method: "DELETE",
      token,
    });
    response.writeHead(204).end();
    return;
  }

  if (path === "/api/lists" && method === "GET") {
    let lists = await supabaseRequest(
      "/rest/v1/todo_lists?select=id,name,color,is_default,created_at&order=created_at.asc",
      { token },
    );
    if (!lists.some((list) => list.is_default)) {
      try {
        await supabaseRequest("/rest/v1/todo_lists", {
          method: "POST",
          body: { user_id: user.id, name: "Tasks", color: "#8764b8", is_default: true },
          token,
        });
      } catch (error) {
        if (error.status !== 409) throw error;
      }
      lists = await supabaseRequest(
        "/rest/v1/todo_lists?select=id,name,color,is_default,created_at&order=created_at.asc",
        { token },
      );
    }
    sendJson(response, 200, lists);
    return;
  }
  if (path === "/api/lists" && method === "POST") {
    const body = await readJson(request);
    if (typeof body.name !== "string" || !body.name.trim() || body.name.length > 40) {
      const error = new Error("List name must be between 1 and 40 characters.");
      error.status = 400;
      throw error;
    }
    const lists = await supabaseRequest("/rest/v1/todo_lists", {
      method: "POST",
      body: {
        user_id: user.id,
        name: body.name.trim(),
        color: "#0078d4",
        is_default: false,
      },
      token,
    });
    sendJson(response, 201, lists[0]);
    return;
  }

  sendJson(response, 404, { message: "API route not found." });
}

function sendApiError(response, error) {
  const status = Number.isInteger(error.status) ? error.status : 502;
  if (status >= 500) console.error("API request failed:", error);
  sendJson(response, status, { message: error.message || "API request failed." });
}

createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host ?? "localhost"}`);
  if (url.pathname.startsWith("/api/")) {
    try {
      await handleApi(request, response, url);
    } catch (error) {
      sendApiError(response, error);
    }
    return;
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405).end("Method not allowed");
    return;
  }
  const pathname = url.pathname === "/" ? "/public/index.html" : url.pathname;
  const filePath = resolve(root, `.${pathname}`);
  if (filePath !== root && !filePath.startsWith(`${root}${sep}`)) {
    response.writeHead(403).end("Forbidden");
    return;
  }

  try {
    const content = await readFile(filePath);
    response.writeHead(200, {
      "Content-Type": contentTypes[extname(filePath)] ?? "application/octet-stream",
    });
    response.end(request.method === "HEAD" ? undefined : content);
  } catch (error) {
    if (error.code !== "ENOENT" && error.code !== "EISDIR") {
      console.error("Static file request failed:", error);
      response.writeHead(500).end("Internal server error");
      return;
    }
    response.writeHead(404).end("Not found");
  }
}).listen(port, () => {
  console.log(`Todo app running at http://localhost:${port}`);
});
