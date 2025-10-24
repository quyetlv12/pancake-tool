// discover-multilogin-fast.js
// Fast scan for MultiLogin-like local server by checking only "/" and "/clb".
// Usage:
//   node discover-multilogin-fast.js            # scans default range 1024..65535
//   node discover-multilogin-fast.js 30000 40000  # scan custom range
// Output:
//   - prints matched ports to console
//   - saves matches to ./multilogin-matches.json

const net = require('net');
const axios = require('axios');
const fs = require('fs');

const args = process.argv.slice(2);
const RANGE_START = args[0] ? parseInt(args[0], 10) : 1024;
const RANGE_END = args[1] ? parseInt(args[1], 10) : 65535;

const CONNECT_TIMEOUT_MS = 100;   // TCP connect timeout (short)
const HTTP_TIMEOUT_MS = 800;      // HTTP request timeout (short)
const CONCURRENCY = 1200;         // number of parallel workers (adjust if CPU/memory limited)
const TEST_PATHS = ['/clb/rest/v1']; // minimal paths to check

// Quick TCP port check
function isTcpOpen(port, host = '127.0.0.1', timeout = CONNECT_TIMEOUT_MS) {
  return new Promise((resolve) => {
    const s = new net.Socket();
    let done = false;
    s.setTimeout(timeout);
    s.once('connect', () => { done = true; s.destroy(); resolve(true); });
    s.once('timeout', () => { if (!done) { done = true; s.destroy(); resolve(false); } });
    s.once('error', () => { if (!done) { done = true; s.destroy(); resolve(false); } });
    s.connect(port, host);
  });
}

// GET request, capture JSON or text up to limit
async function quickGet(port, path) {
  const url = `http://127.0.0.1:${port}${path}`;
  try {
    const r = await axios.get(url, {
      timeout: HTTP_TIMEOUT_MS,
      validateStatus: () => true, // collect non-2xx too
      maxRedirects: 1,
    });
    let snippet = null;
    const ct = (r.headers['content-type'] || '').toLowerCase();
    if (ct.includes('application/json')) {
      // normalize to stringified JSON
      try { snippet = JSON.stringify(r.data); } catch (e) { snippet = String(r.data).slice(0,2000); }
    } else if (typeof r.data === 'string') {
      snippet = r.data.slice(0,2000);
    } else {
      snippet = String(r.data).slice(0,2000);
    }
    return { ok: true, status: r.status, contentType: ct, snippet, headers: r.headers, url };
  } catch (err) {
    return { ok: false, error: err.message, url };
  }
}

// Strict pattern match for the snippet you provided:
// JSON with message === "Not Found" and _links.self.href contains "/clb"
function matchesDesiredSnippet(snippet) {
  if (!snippet) return false;
  try {
    const obj = typeof snippet === 'string' ? JSON.parse(snippet) : snippet;
    if (!obj || typeof obj !== 'object') return false;
    const msg = obj.message;
    if (!msg || String(msg) !== 'Not Found') return false;
    const href = obj._links?.self?.href;
    if (!href) return false;
    // match '/clb' specifically (or containing '/clb')
    if (String(href).includes('/clb')) return true;
    // also accept exact "/" if you want: uncomment next line
    // if (String(href) === '/') return true;
    return false;
  } catch (e) {
    // if not valid JSON, fallback to substring match (less strict)
    const s = String(snippet);
    return s.includes('"message":"Not Found"') && s.includes('"/clb"');
  }
}

// Probe single port: tcp check + http checks on TEST_PATHS
async function probePort(port) {
  const open = await isTcpOpen(port);
  if (!open) return null;
  // try both paths quickly (parallel)
  const checks = await Promise.all(TEST_PATHS.map(p => quickGet(port, p)));
  // find any check whose snippet matches pattern
  for (const c of checks) {
    if (c.ok && c.snippet && matchesDesiredSnippet(c.snippet)) {
      // return useful info for saving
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

// Pool worker scanner
async function runScan(start, end) {
  console.log(`Scanning ports ${start} → ${end} (TCP quick-check then GET ${TEST_PATHS.join(', ')})`);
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
        if (r) {
          results.push(r);
          console.log(`[MATCH] port=${r.port} path=${r.matchedPath} status=${r.status} url=${r.url}`);
        }
      } catch (e) {
        // ignore per-port errors to keep scanning fast
      }
    }
  }

  const workers = [];
  const workerCount = Math.min(CONCURRENCY, ports.length);
  for (let w = 0; w < workerCount; w++) workers.push(worker());
  await Promise.all(workers);
  return results;
}

(async () => {
  try {
    const found = await runScan(RANGE_START, RANGE_END);
    if (!found || found.length === 0) {
      console.log('No matching ports found.');
      process.exit(0);
    }
    const outFile = 'multilogin-matches.json';
    fs.writeFileSync(outFile, JSON.stringify(found, null, 2), 'utf8');
    console.log(`Saved ${found.length} match(es) to ./${outFile}`);
    found.forEach(f => console.log(` -> port ${f.port} (path ${f.matchedPath})`));
  } catch (err) {
    console.error('Scan error:', err);
    process.exit(1);
  }
})();
