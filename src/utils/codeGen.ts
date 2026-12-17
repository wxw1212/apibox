import type { ApiRequest } from "../types/pingbox";
import { syncUrlWithParams } from "./urlParams";

export type SnippetLang = "curl" | "fetch" | "python";

function resolveVars(str: string, vars: Record<string, string>): string {
  return str.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (match, key: string) =>
    key in vars ? vars[key] : match,
  );
}

export function generateCodeSnippet(
  req: ApiRequest,
  vars: Record<string, string>,
  lang: SnippetLang,
): string {
  const url = resolveVars(syncUrlWithParams(req.url, req.params), vars);
  const headers: [string, string][] = req.headers
    .filter((h) => h.enabled && h.key.trim())
    .map((h) => [resolveVars(h.key, vars), resolveVars(h.value, vars)]);

  if (req.auth.type === "bearer" && req.auth.token.trim()) {
    headers.push([
      "Authorization",
      `Bearer ${resolveVars(req.auth.token, vars)}`,
    ]);
  } else if (req.auth.type === "basic") {
    const token = btoa(
      `${resolveVars(req.auth.username, vars)}:${resolveVars(req.auth.password, vars)}`,
    );
    headers.push(["Authorization", `Basic ${token}`]);
  } else if (
    req.auth.type === "apiKey" &&
    req.auth.addTo === "header" &&
    req.auth.key.trim()
  ) {
    headers.push([
      resolveVars(req.auth.key, vars),
      resolveVars(req.auth.value, vars),
    ]);
  }

  let bodyStr = "";
  if (req.body.type === "json") {
    bodyStr = resolveVars(req.body.content, vars);
    if (!headers.some(([k]) => k.toLowerCase() === "content-type")) {
      headers.push(["Content-Type", "application/json"]);
    }
  } else if (req.body.type === "raw") {
    bodyStr = resolveVars(req.body.content, vars);
  } else if (req.body.type === "formUrlEncoded") {
    bodyStr = req.body.fields
      .filter((f) => f.enabled && f.key.trim())
      .map(
        (f) =>
          `${encodeURIComponent(resolveVars(f.key, vars))}=${encodeURIComponent(resolveVars(f.value, vars))}`,
      )
      .join("&");
    if (!headers.some(([k]) => k.toLowerCase() === "content-type")) {
      headers.push(["Content-Type", "application/x-www-form-urlencoded"]);
    }
  }

  if (lang === "curl") {
    const lines = [`curl -X ${req.method} '${url}'`];
    for (const [k, v] of headers) {
      lines.push(`  -H '${k}: ${v}'`);
    }
    if (bodyStr) {
      lines.push(`  --data-raw '${bodyStr.replace(/'/g, "'\\''")}'`);
    }
    return lines.join(" \\\n");
  }

  if (lang === "fetch") {
    const headerObj = Object.fromEntries(headers);
    const opts: Record<string, unknown> = {
      method: req.method,
      headers: headerObj,
    };
    if (bodyStr && req.method !== "GET" && req.method !== "HEAD") {
      opts.body = bodyStr;
    }
    return `const response = await fetch("${url}", ${JSON.stringify(opts, null, 2)});\nconst data = await response.text();\nconsole.log(response.status, data);`;
  }

  // python requests
  const headerObj = Object.fromEntries(headers);
  const pyLines = [
    "import requests",
    "",
    `url = "${url}"`,
    `headers = ${JSON.stringify(headerObj, null, 4)}`,
  ];
  if (bodyStr && req.method !== "GET" && req.method !== "HEAD") {
    pyLines.push(`data = ${JSON.stringify(bodyStr)}`);
    pyLines.push(
      `response = requests.request("${req.method}", url, headers=headers, data=data)`,
    );
  } else {
    pyLines.push(`response = requests.request("${req.method}", url, headers=headers)`);
  }
  pyLines.push("print(response.status_code, response.text)");
  return pyLines.join("\n");
}
