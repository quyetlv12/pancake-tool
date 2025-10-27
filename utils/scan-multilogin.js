// scan-multilogin.js
// Quét cổng trên máy để tìm MultiLogin REST API đang chạy, không dùng file trung gian
// Export: findMultiLoginPorts(start, end) -> trả về danh sách kết quả { port, matchedPath, status, url, headers }

const net = require('net');
const axios = require('axios');

const CONNECT_TIMEOUT_MS = 120;    // TCP connect timeout ngắn
const HTTP_TIMEOUT_MS = 900;       // HTTP request timeout ngắn
const CONCURRENCY = 600;           // số worker song song
const TEST_PATHS = ['/clb/rest/v1'];

function isTcpOpen(port, host = '127.0.0.1', timeout = CONNECT_TIMEOUT_MS) {
  return new Promise((resolve) => {
    const s = new net.Socket();
    let done = false;
    s.setTimeout(timeout);
    s.once('connect', () => { done = true; s.destroy(); resolve(true); });
    s.once('timeout', () => { if (!done) { done = true; s.destroy(); resolve(false); } });
    s.once('error', () => { if (!done) { done = true; s.destroy(); resolve(false); } });
    try {
      s.connect(port, host);
    } catch {
      resolve(false);
    }
  });
}

async function quickGet(port, path) {
  const url = `http://127.0.0.1:${port}${path}`;
  try {
    const r = await axios.get(url, {
      timeout: HTTP_TIMEOUT_MS,
      validateStatus: () => true,
      maxRedirects: 1,
    });
    let snippet = null;
    const ct = (r.headers['content-type'] || '').toLowerCase();
    if (ct.includes('application/json')) {
      try { snippet = JSON.stringify(r.data); } catch (e) { snippet = String(r.data).slice(0, 2000); }
    } else if (typeof r.data === 'string') {
      snippet = r.data.slice(0, 2000);
    } else {
      snippet = String(r.data).slice(0, 2000);
    }
    return { ok: true, status: r.status, contentType: ct, snippet, headers: r.headers, url };
  } catch (err) {
    return { ok: false, error: err.message, url };
  }
}

function matchesDesiredSnippet(snippet) {
  if (!snippet) return false;
  try {
    const obj = typeof snippet === 'string' ? JSON.parse(snippet) : snippet;
    if (!obj || typeof obj !== 'object') return false;
    const msg = obj.message;
    if (!msg || String(msg) !== 'Not Found') return false;
    const href = obj._links?.self?.href;
    if (!href) return false;
    return String(href).includes('/clb');
  } catch (e) {
    const s = String(snippet);
    return s.includes('"message":"Not Found"') && s.includes('"/clb"');
  }
}

async function probePort(port) {
  const open = await isTcpOpen(port);
  if (!open) return null;
  const checks = await Promise.all(TEST_PATHS.map(p => quickGet(port, p)));
  for (const c of checks) {
    if (c.ok && c.snippet && matchesDesiredSnippet(c.snippet)) {
      return {
        port,
        matchedPath: TEST_PATHS[checks.indexOf(c)],
        status: c.status,
        snippet: c.snippet,
        url: c.url,
        headers: c.headers || {}
      };
    }
  }
  return null;
}

async function findMultiLoginPorts(start = 30000, end = 50000) {
  const ports = [];
  for (let p = start; p <= end; p++) ports.push(p);
  const results = [];
  let idx = 0;

  async function worker() {
    while (true) {
      const i = idx++;
      if (i >= ports.length) break;
      const port = ports[i];
      try {
        const r = await probePort(port);
        if (r) results.push(r);
      } catch {
        // bỏ qua lỗi từng cổng
      }
    }
  }

  const workers = [];
  const workerCount = Math.min(CONCURRENCY, ports.length);
  for (let w = 0; w < workerCount; w++) workers.push(worker());
  await Promise.all(workers);
  return results.sort((a, b) => a.port - b.port);
}

module.exports = { findMultiLoginPorts };