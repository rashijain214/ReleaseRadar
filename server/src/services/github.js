import axios from "axios";

const github = axios.create({
  baseURL: "https://api.github.com",
  headers: {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28"
  },
  timeout: 15000
});

export async function githubRequest(token, path, params) {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await github.get(path, {
        params,
        headers: { Authorization: `Bearer ${token}` }
      });
    } catch (error) {
      lastError = error;
      const status = error.response?.status;
      const retryable = !status || status === 429 || status >= 500;
      if (!retryable || attempt === 2) throw error;

      const retryAfter = Number(error.response?.headers?.["retry-after"]);
      const delay = Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 5000)
        : 250 * (attempt + 1);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw lastError;
}

export async function githubPaginatedList(token, path, params = {}, dataKey = null) {
  const results = [];
  for (let page = 1; page <= 20; page += 1) {
    const response = await githubRequest(token, path, { ...params, per_page: 100, page });
    const rows = dataKey ? response.data?.[dataKey] : response.data;
    if (!Array.isArray(rows)) {
      throw new Error(`Unexpected GitHub list response from ${path}.`);
    }
    results.push(...rows);
    if (!/rel="next"/.test(response.headers.link || "")) return results;
  }
  return results;
}

export function githubErrorMessage(error) {
  const status = error.response?.status;
  if (status === 401 || status === 403) {
    return "GitHub authorization failed or lacks permission. Reconnect GitHub and try again.";
  }
  if (status === 404) return "The requested GitHub resource was not found or is not accessible.";
  if (status === 429 || (status === 403 && error.response?.headers?.["x-ratelimit-remaining"] === "0")) {
    return "GitHub API rate limit reached. Wait for the reset time and try again.";
  }
  return "GitHub is temporarily unavailable. Please try again.";
}
