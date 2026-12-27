const SESSION_KEY = "my-personal-todo-session";
let session = readSession();
let refreshInProgress;

function readSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
}

function saveSession(value) {
  session = value;
  if (value) localStorage.setItem(SESSION_KEY, JSON.stringify(value));
  else localStorage.removeItem(SESSION_KEY);
}

async function parseResponse(response) {
  const text = await response.text();
  let result = null;
  if (text) {
    try {
      result = JSON.parse(text);
    } catch {
      result = { message: text };
    }
  }
  if (!response.ok) {
    const error = new Error(result?.message ?? result?.msg ?? "The request failed.");
    error.status = response.status;
    throw error;
  }
  return result;
}

async function publicRequest(path, body) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return parseResponse(response);
}

function saveAuthResponse(result) {
  if (result?.access_token && result?.refresh_token) {
    saveSession({
      accessToken: result.access_token,
      refreshToken: result.refresh_token,
      expiresAt: Date.now() + (result.expires_in ?? 3600) * 1000,
    });
  }
  return result;
}

async function refreshSession() {
  if (!session?.refreshToken) {
    saveSession(null);
    throw new Error("Your session has expired. Please sign in again.");
  }
  if (!refreshInProgress) {
    refreshInProgress = publicRequest("/api/auth/refresh", {
      refresh_token: session.refreshToken,
    })
      .then(saveAuthResponse)
      .catch((error) => {
        saveSession(null);
        window.dispatchEvent(new Event("todo-auth-expired"));
        throw error;
      })
      .finally(() => {
        refreshInProgress = undefined;
      });
  }
  return refreshInProgress;
}

async function authenticatedRequest(path, options = {}, mayRefresh = true) {
  if (!session?.accessToken) {
    const error = new Error("Please sign in to continue.");
    error.status = 401;
    throw error;
  }
  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${session.accessToken}`);
  if (options.body !== undefined) headers.set("Content-Type", "application/json");
  const response = await fetch(path, {
    ...options,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  if (response.status === 401 && mayRefresh) {
    await refreshSession();
    return authenticatedRequest(path, options, false);
  }
  return parseResponse(response);
}

export const api = {
  get hasSession() {
    return Boolean(session?.accessToken);
  },
  async signUp(email, password) {
    return saveAuthResponse(await publicRequest("/api/auth/signup", { email, password }));
  },
  async signIn(email, password) {
    return saveAuthResponse(await publicRequest("/api/auth/login", { email, password }));
  },
  getUser() {
    return authenticatedRequest("/api/auth/user");
  },
  async signOut() {
    try {
      if (session?.accessToken) {
        await authenticatedRequest("/api/auth/logout", { method: "POST", body: {} });
      }
    } finally {
      saveSession(null);
    }
  },
  request(path, options) {
    return authenticatedRequest(path, options);
  },
  clearSession() {
    saveSession(null);
  },
};
