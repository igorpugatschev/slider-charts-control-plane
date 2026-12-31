# DevTools JS Snippets Reference

Canonical source for approved Slider AI QA probes that may be executed in
Chrome DevTools Console, CDP `Runtime.evaluate`, or Playwright `page.evaluate`.

## Rules

- Review every probe before execution.
- Prefer read-only probes.
- Redact tokens, cookies, passwords, emails, Authorization headers, and long ids.
- Do not paste unknown external scripts into DevTools Console.
- Do not commit raw runtime dumps.
- Production is read-only and requires explicit approval.

## Redaction Helper

```js
const redact = (value) => {
  const text = String(value ?? "");
  return text
    .replace(/Bearer\s+[A-Za-z0-9._-]+/g, "Bearer <redacted>")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "<email>")
    .replace(/eyJ[A-Za-z0-9._-]+/g, "<jwt>")
    .replace(/([?&](token|password|cookie|authorization)=)[^&]+/gi, "$1<redacted>")
    .slice(0, 500);
};
```

## Probe: page-health

Read-only. Basic page runtime health.

```js
(() => ({
  url: location.href,
  title: document.title,
  readyState: document.readyState,
  bodyTextLength: document.body?.innerText?.length ?? 0,
  h1: [...document.querySelectorAll("h1")].map((node) => node.innerText.trim()).filter(Boolean),
  timestamp: new Date().toISOString(),
}))();
```

## Probe: storage-audit

Read-only. Lists storage keys and redacted value previews.

```js
(() => {
  const redact = (value) => String(value ?? "")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/g, "Bearer <redacted>")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "<email>")
    .replace(/eyJ[A-Za-z0-9._-]+/g, "<jwt>")
    .slice(0, 160);

  const dump = (storage) => Object.fromEntries(
    Array.from({ length: storage.length }, (_, index) => {
      const key = storage.key(index);
      return [key, redact(storage.getItem(key))];
    })
  );

  return {
    localStorage: dump(localStorage),
    sessionStorage: dump(sessionStorage),
  };
})();
```

## Probe: security-leak-scan

Read-only. Looks for obvious sensitive data in DOM and storage.

```js
(() => {
  const patterns = {
    jwt: /eyJ[A-Za-z0-9._-]+/g,
    bearer: /Bearer\s+[A-Za-z0-9._-]+/g,
    email: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
    passwordKey: /password|passwd|pwd/i,
  };

  const body = document.body?.innerText ?? "";
  const storageKeys = [
    ...Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index)),
    ...Array.from({ length: sessionStorage.length }, (_, index) => sessionStorage.key(index)),
  ].filter(Boolean);

  return {
    domJwtCount: (body.match(patterns.jwt) ?? []).length,
    domBearerCount: (body.match(patterns.bearer) ?? []).length,
    domEmailCount: (body.match(patterns.email) ?? []).length,
    suspiciousStorageKeys: storageKeys.filter((key) => patterns.passwordKey.test(key)),
  };
})();
```

## Probe: console-capture-install

MUTATION: patches console methods in the page. Use before reproducing a scenario.

```js
(() => {
  window.__sliderQaConsoleEvents = [];
  const levels = ["error", "warn"];
  for (const level of levels) {
    const original = console[level];
    console[level] = (...args) => {
      window.__sliderQaConsoleEvents.push({
        level,
        args: args.map((arg) => String(arg).slice(0, 300)),
        timestamp: new Date().toISOString(),
      });
      return original.apply(console, args);
    };
  }
  window.addEventListener("error", (event) => {
    window.__sliderQaConsoleEvents.push({
      level: "window.error",
      message: String(event.message).slice(0, 300),
      timestamp: new Date().toISOString(),
    });
  });
  window.addEventListener("unhandledrejection", (event) => {
    window.__sliderQaConsoleEvents.push({
      level: "unhandledrejection",
      reason: String(event.reason).slice(0, 300),
      timestamp: new Date().toISOString(),
    });
  });
  return { installed: true };
})();
```

## Probe: console-capture-read

Read-only after `console-capture-install`.

```js
(() => ({
  count: window.__sliderQaConsoleEvents?.length ?? 0,
  events: window.__sliderQaConsoleEvents ?? [],
}))();
```

## Probe: network-capture-install

MUTATION: patches `fetch` and `XMLHttpRequest`. Captures metadata only, no body.

```js
(() => {
  window.__sliderQaNetworkEvents = [];

  const redactUrl = (url) => String(url)
    .replace(/([?&](token|password|cookie|authorization)=)[^&]+/gi, "$1<redacted>");

  const originalFetch = window.fetch;
  window.fetch = async (...args) => {
    const startedAt = performance.now();
    const response = await originalFetch(...args);
    window.__sliderQaNetworkEvents.push({
      type: "fetch",
      method: args[1]?.method ?? "GET",
      url: redactUrl(args[0]?.url ?? args[0]),
      status: response.status,
      durationMs: Math.round(performance.now() - startedAt),
      timestamp: new Date().toISOString(),
    });
    return response;
  };

  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this.__sliderQaMeta = { method, url: redactUrl(url), startedAt: 0 };
    return originalOpen.call(this, method, url, ...rest);
  };
  XMLHttpRequest.prototype.send = function (...args) {
    if (this.__sliderQaMeta) this.__sliderQaMeta.startedAt = performance.now();
    this.addEventListener("loadend", () => {
      const meta = this.__sliderQaMeta;
      if (!meta) return;
      window.__sliderQaNetworkEvents.push({
        type: "xhr",
        method: meta.method,
        url: meta.url,
        status: this.status,
        durationMs: Math.round(performance.now() - meta.startedAt),
        timestamp: new Date().toISOString(),
      });
    });
    return originalSend.apply(this, args);
  };

  return { installed: true };
})();
```

## Probe: network-capture-read

Read-only after `network-capture-install`.

```js
(() => ({
  count: window.__sliderQaNetworkEvents?.length ?? 0,
  events: window.__sliderQaNetworkEvents ?? [],
}))();
```

## Probe: performance-summary

Read-only. Basic navigation/resource timing summary.

```js
(() => {
  const navigation = performance.getEntriesByType("navigation")[0];
  const resources = performance.getEntriesByType("resource");
  return {
    navigation: navigation ? {
      domContentLoadedMs: Math.round(navigation.domContentLoadedEventEnd),
      loadEventMs: Math.round(navigation.loadEventEnd),
      transferSize: navigation.transferSize,
    } : null,
    resourceCount: resources.length,
    slowResources: resources
      .filter((entry) => entry.duration > 1000)
      .slice(0, 20)
      .map((entry) => ({
        name: entry.name.split("?")[0].slice(0, 180),
        durationMs: Math.round(entry.duration),
        transferSize: entry.transferSize,
      })),
  };
})();
```

## Probe: editor-dom-state

Read-only. Heuristic editor state check when app internals are unavailable.

```js
(() => ({
  url: location.href,
  canvasLikeNodes: document.querySelectorAll("canvas, [class*='canvas'], [class*='slide']").length,
  editableNodes: document.querySelectorAll("[contenteditable='true'], textarea, input").length,
  selectedNodes: document.querySelectorAll("[aria-selected='true'], .selected, [class*='selected']").length,
  visibleButtons: [...document.querySelectorAll("button")]
    .filter((button) => button.offsetParent)
    .slice(0, 30)
    .map((button) => button.innerText.trim() || button.getAttribute("aria-label"))
    .filter(Boolean),
}))();
```
