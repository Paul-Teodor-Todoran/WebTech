const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM, VirtualConsole } = require('jsdom');

const template = fs.readFileSync('demo/myapp/templates/html/resources.html', 'utf8');
const script = fs.readFileSync('demo/myapp/static/JS/resources.js', 'utf8');
const repository = {
    full_name: 'django/django', html_url: 'https://github.com/django/django',
    description: 'Web framework', language: 'Python', stargazers_count: 100,
};
const publication = {
    DOI: '10.1234/example', title: ['Accessible web'], publisher: 'Example Press',
    published: { 'date-parts': [[2026, 12, 10]] },
};
const ok = data => ({ ok: true, status: 200, json: async () => data });
const flush = () => new Promise(resolve => setImmediate(resolve));

function page(t, fetcher, savedQuery) {
    const dom = new JSDOM(template, {
        url: 'http://localhost/resources/', runScripts: 'outside-only',
        virtualConsole: new VirtualConsole(),
    });
    const { window } = dom;
    const timers = new Map();
    let timerId = 0;
    window.setTimeout = (callback, delay) => {
        timers.set(++timerId, { callback, delay });
        return timerId;
    };
    window.clearTimeout = id => timers.delete(id);
    window.fetch = fetcher;
    window.Blob = Blob;
    window.URL.createObjectURL = () => 'blob:http://localhost/test';
    window.URL.revokeObjectURL = () => {};
    if (savedQuery) window.localStorage.setItem('webtech.resources.lastQuery', savedQuery);
    window.eval(script);
    t.after(() => window.close());
    return { window, document: window.document, timers };
}

async function submit(p, query = 'django', source = 'both') {
    p.document.getElementById('queryInput').value = query;
    p.document.getElementById('sourceInput').value = source;
    p.document.getElementById('searchForm').dispatchEvent(new p.window.Event('submit', { cancelable: true }));
    await flush();
}

test('parallel search shows loading, blocks duplicate submission, renders both sources, and saves query', async t => {
    const requests = [];
    const p = page(t, (url, options) => new Promise(resolve => requests.push({ url, options, resolve })));
    await submit(p, 'web accessibility');
    assert.equal(requests.length, 2);
    assert.equal(p.document.getElementById('status').textContent, 'Loading...');
    assert.equal(p.document.getElementById('searchBtn').disabled, true);
    assert.equal(p.document.getElementById('results').getAttribute('aria-busy'), 'true');
    assert.ok(requests.every(request => request.url.includes('web%20accessibility')));
    assert.ok(requests.every(request => request.options.signal instanceof p.window.AbortSignal));
    await submit(p, 'another query');
    assert.equal(requests.length, 2);
    requests[0].resolve(ok({ items: [repository] }));
    requests[1].resolve(ok({ message: { items: [publication] } }));
    await flush();
    assert.equal(p.document.querySelectorAll('.resource-card').length, 2);
    assert.equal(p.document.getElementById('status').textContent, 'Loaded 2 result(s).');
    assert.equal(p.document.getElementById('searchBtn').disabled, false);
    assert.equal(p.document.getElementById('exportBtn').disabled, false);
    assert.equal(p.document.getElementById('results').getAttribute('aria-busy'), 'false');
    assert.equal(p.window.localStorage.getItem('webtech.resources.lastQuery'), 'web accessibility');
    assert.equal(p.timers.size, 0);
});

test('restores saved query on page load without making an automatic request', async t => {
    let calls = 0;
    const p = page(t, () => { calls++; }, 'typescript');
    await flush();
    assert.equal(p.document.getElementById('queryInput').value, 'typescript');
    assert.equal(calls, 0);
});

test('empty input makes no request', async t => {
    let calls = 0;
    const p = page(t, () => { calls++; });
    await submit(p, '   ');
    assert.equal(calls, 0);
    assert.equal(p.document.getElementById('status').textContent, 'Please enter a search term.');
});

test('empty results clear old cards and disable CSV export', async t => {
    let empty = false;
    const p = page(t, async () => ok({ items: empty ? [] : [repository] }));
    await submit(p, 'django', 'github');
    empty = true;
    await submit(p, 'no-match', 'github');
    assert.equal(p.document.getElementById('status').textContent, 'No results found.');
    assert.equal(p.document.querySelectorAll('.resource-card').length, 0);
    assert.equal(p.document.getElementById('exportBtn').disabled, true);
});

test('HTTP 404 is reported even though fetch resolves', async t => {
    const p = page(t, async () => ({ ok: false, status: 404 }));
    await submit(p, 'django', 'github');
    assert.equal(p.document.getElementById('status').textContent, 'Load failed: HTTP 404');
    assert.equal(p.document.getElementById('searchBtn').disabled, false);
    assert.equal(p.timers.size, 0);
});

test('network failure shows error and allows a successful retry', async t => {
    let offline = true;
    const p = page(t, async () => {
        if (offline) throw new p.window.TypeError('Failed to fetch');
        return ok({ items: [repository] });
    });
    await submit(p, 'django', 'github');
    assert.match(p.document.getElementById('status').textContent, /^Load failed:/);
    assert.equal(p.document.getElementById('status').dataset.state, 'error');
    assert.equal(p.document.getElementById('searchBtn').disabled, false);
    offline = false;
    await submit(p, 'django', 'github');
    assert.equal(p.document.querySelectorAll('.resource-card').length, 1);
});

test('5000ms timeout aborts fetch and releases loading controls', async t => {
    const p = page(t, (url, { signal }) => new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(new p.window.DOMException('Aborted', 'AbortError')));
    }));
    await submit(p, 'django', 'github');
    assert.equal(p.timers.size, 1);
    const timeout = [...p.timers.values()][0];
    assert.equal(timeout.delay, 5000);
    timeout.callback();
    await flush();
    assert.equal(p.document.getElementById('status').textContent, 'Load failed: Request timed out after 5 seconds.');
    assert.equal(p.document.getElementById('searchBtn').disabled, false);
    assert.equal(p.document.getElementById('exportBtn').disabled, true);
    assert.equal(p.timers.size, 0);
});

test('API text is not HTML and unsafe link schemes are not rendered', async t => {
    const malicious = { ...repository, full_name: '<img src=x onerror=alert(1)>', html_url: 'javascript:alert(1)' };
    const p = page(t, async () => ok({ items: [malicious] }));
    await submit(p, 'test', 'github');
    assert.equal(p.document.querySelector('.resource-card h2').textContent, malicious.full_name);
    assert.equal(p.document.querySelectorAll('#results img, #results script, #results a').length, 0);
});

test('storage restrictions do not turn a successful search into a failure', async t => {
    const p = page(t, async () => ok({ message: { items: [publication] } }));
    Object.defineProperty(p.window, 'localStorage', { get() { throw new Error('Storage disabled'); } });
    await submit(p, 'accessibility', 'crossref');
    assert.equal(p.document.getElementById('status').textContent, 'Loaded 1 result(s).');
});

test('invalid API structure and rate limiting display useful errors', async t => {
    let limited = false;
    const p = page(t, async () => limited ? { ok: false, status: 429 } : ok({}));
    await submit(p, 'test', 'github');
    assert.match(p.document.getElementById('status').textContent, /Invalid GitHub response/);
    limited = true;
    await submit(p, 'test', 'github');
    assert.match(p.document.getElementById('status').textContent, /HTTP 429.*Wait before retrying/);
});

test('CSV exports displayed results, escapes quotes and neutralizes spreadsheet formulas', async t => {
    const p = page(t, async () => ok({ items: [{ ...repository, full_name: '=SUM(1,2)', description: 'Say "hello"' }] }));
    let exported;
    let revoked;
    p.window.URL.createObjectURL = blob => { exported = blob; return 'blob:http://localhost/export'; };
    p.window.URL.revokeObjectURL = url => { revoked = url; };
    await submit(p, 'test', 'github');
    p.document.getElementById('exportBtn').click();
    const csv = await exported.text();
    assert.match(csv, /"'=SUM\(1,2\)"/);
    assert.match(csv, /"Say ""hello"""/);
    assert.match(csv, /django\/django/);
    assert.equal(p.document.querySelectorAll('a[download]').length, 0);
    [...p.timers.values()][0].callback();
    assert.equal(revoked, 'blob:http://localhost/export');
});
