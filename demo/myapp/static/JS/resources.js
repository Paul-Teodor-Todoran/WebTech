"use strict";
// API Card - verified 2026-12-10, without credentials, Origin: http://127.0.0.1:8000
// API Name: GitHub REST API (public repository search)
// Base URL: https://api.github.com
// Endpoint used: /search/repositories?q=django&per_page=6&sort=stars
// HTTP method: GET
// Status code seen: 200; Access-Control-Allow-Origin: *
// Fields used: items[].full_name, html_url, description, language, stargazers_count
// Docs: https://docs.github.com/en/rest/search/search#search-repositories
// Public search needs no key; GitHub limits unauthenticated search requests.
//
// API Card - verified 2026-12-10, without credentials, Origin: http://127.0.0.1:8000
// API Name: Crossref Metadata Search
// Base URL: https://api.crossref.org
// Endpoint used: /works?query.title=django&rows=6&select=DOI,title,publisher,published
// HTTP method: GET
// Status code seen: 200; Access-Control-Allow-Origin: *
// Fields used: message.items[].DOI, title[], publisher, published.date-parts[][]
// Docs: https://www.crossref.org/documentation/retrieve-metadata/rest-api/
// Directory: https://github.com/public-apis/public-apis
// Keep this page's declarations separate from the existing classic scripts.
(() => {
    const searchForm = document.getElementById("searchForm");
    const queryInput = document.getElementById("queryInput");
    const sourceInput = document.getElementById("sourceInput");
    const searchBtn = document.getElementById("searchBtn");
    const exportBtn = document.getElementById("exportBtn");
    const statusEl = document.getElementById("status");
    const resultsEl = document.getElementById("results");
    const storageKey = "webtech.resources.lastQuery";
    let displayedResources = [];
    // Step 5: HTTP failures do not reject fetch, so check response.ok explicitly.
    async function getJSON(url) {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 5000);
        try {
            const response = await fetch(url, { signal: controller.signal });
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            return await response.json();
        }
        catch (error) {
            if (controller.signal.aborted) {
                throw new Error("Request timed out after 5 seconds.");
            }
            throw error;
        }
        finally {
            window.clearTimeout(timer);
        }
    }
    function buildURL(source, query) {
        const encoded = encodeURIComponent(query);
        return source === "github"
            ? `https://api.github.com/search/repositories?q=${encoded}&per_page=6&sort=stars`
            : `https://api.crossref.org/works?query.title=${encoded}&rows=6&select=DOI,title,publisher,published`;
    }
    async function loadRepositories(query) {
        const data = await getJSON(buildURL("github", query));
        if (!Array.isArray(data.items)) {
            throw new Error("Invalid GitHub response.");
        }
        return data.items.map(item => ({
            source: "GitHub",
            title: item.full_name,
            detail: item.description || "Fără descriere.",
            metadata: `${item.language || "Limbaj nespecificat"} · ${item.stargazers_count} stele`,
            url: item.html_url,
        }));
    }
    async function loadPublications(query) {
        var _a;
        const data = await getJSON(buildURL("crossref", query));
        if (!Array.isArray((_a = data.message) === null || _a === void 0 ? void 0 : _a.items)) {
            throw new Error("Invalid Crossref response.");
        }
        return data.message.items.map(item => { var _a, _b, _c, _d; var _e; return ({
            source: "Crossref",
            title: ((_a = item.title) === null || _a === void 0 ? void 0 : _a[0]) || "Publicație fără titlu",
            detail: item.publisher || "Editură nespecificată",
            metadata: `Publicat: ${(_e = (_d = (_c = (_b = item.published) === null || _b === void 0 ? void 0 : _b["date-parts"]) === null || _c === void 0 ? void 0 : _c[0]) === null || _d === void 0 ? void 0 : _d[0]) !== null && _e !== void 0 ? _e : "an necunoscut"}`,
            url: `https://doi.org/${encodeURIComponent(item.DOI)}`,
        }); });
    }
    function setStatus(text, state) {
        statusEl.textContent = text;
        statusEl.dataset.state = state;
    }
    function createCard(item) {
        const card = document.createElement("article");
        card.className = "resource-card";
        const source = document.createElement("p");
        source.className = "resource-source";
        source.textContent = item.source;
        const title = document.createElement("h2");
        title.textContent = item.title;
        const detail = document.createElement("p");
        detail.textContent = item.detail;
        const metadata = document.createElement("p");
        metadata.className = "resource-meta";
        metadata.textContent = item.metadata;
        card.append(source, title, detail, metadata);
        // API content stays text; only allow known HTTPS destinations for links.
        try {
            const url = new URL(item.url);
            if (url.protocol === "https:" && ["github.com", "doi.org"].includes(url.hostname)) {
                const link = document.createElement("a");
                link.href = url.href;
                link.target = "_blank";
                link.rel = "noopener noreferrer";
                link.textContent = "Deschide resursa";
                card.appendChild(link);
            }
        }
        catch (_a) {
            // A malformed URL does not prevent the remaining fields from displaying.
        }
        return card;
    }
    function render(items) {
        displayedResources = items;
        resultsEl.replaceChildren();
        exportBtn.disabled = items.length === 0;
        items.forEach(item => resultsEl.appendChild(createCard(item)));
        setStatus(items.length ? `Loaded ${items.length} result(s).` : "No results found.", items.length ? "loaded" : "empty");
    }
    async function search() {
        if (searchBtn.disabled)
            return;
        const query = queryInput.value.trim();
        if (!query) {
            setStatus("Please enter a search term.", "empty");
            queryInput.focus();
            return;
        }
        searchBtn.disabled = true;
        exportBtn.disabled = true;
        displayedResources = [];
        resultsEl.replaceChildren();
        resultsEl.setAttribute("aria-busy", "true");
        setStatus("Loading...", "loading");
        try {
            const source = sourceInput.value;
            let items;
            if (source === "github") {
                items = await loadRepositories(query);
            }
            else if (source === "crossref") {
                items = await loadPublications(query);
            }
            else {
                // Bonus: two independent requests run concurrently.
                const [repositories, publications] = await Promise.all([
                    loadRepositories(query), loadPublications(query),
                ]);
                items = [...repositories, ...publications];
            }
            render(items);
            try {
                localStorage.setItem(storageKey, query);
            }
            catch (_a) {
                // Storage may be disabled or full; successful results remain usable.
            }
        }
        catch (error) {
            const message = error instanceof Error ? error.message : "Unknown error";
            const hint = /HTTP (403|429)/.test(message)
                ? " API rate limit reached. Wait before retrying." : "";
            setStatus(`Load failed: ${message}${hint}`, "error");
        }
        finally {
            searchBtn.disabled = false;
            resultsEl.setAttribute("aria-busy", "false");
        }
    }
    searchForm.addEventListener("submit", event => {
        event.preventDefault();
        void search();
    });
    window.addEventListener("DOMContentLoaded", () => {
        try {
            const lastQuery = localStorage.getItem(storageKey);
            if (lastQuery)
                queryInput.value = lastQuery;
        }
        catch (_a) {
            // Browsing without localStorage still supports searching.
        }
    });
    // Bonus: export exactly the currently displayed results using the Blob API.
    exportBtn.addEventListener("click", () => {
        if (!displayedResources.length)
            return;
        function escapeCSV(value) {
            // Prevent spreadsheet formula evaluation when opening untrusted API text.
            const text = /^[\s]*[=+@-]/.test(value) ? `'${value}` : value;
            return `"${text.replace(/"/g, '""')}"`;
        }
        const rows = [
            ["Sursă", "Titlu", "Descriere", "Detalii", "URL"],
            ...displayedResources.map(item => [item.source, item.title, item.detail, item.metadata, item.url]),
        ];
        const csv = rows.map(row => row.map(escapeCSV).join(",")).join("\r\n");
        const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "resurse-web.csv";
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
})();
