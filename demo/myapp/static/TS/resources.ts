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
    interface Repository {
        full_name: string;
        html_url: string;
        description: string | null;
        language: string | null;
        stargazers_count: number;
    }

    interface RepositoryResponse {
        items: Repository[];
    }

    interface Publication {
        DOI: string;
        title?: string[];
        publisher?: string;
        published?: { "date-parts": number[][] };
    }

    interface PublicationResponse {
        message: { items: Publication[] };
    }

    interface Resource {
        source: string;
        title: string;
        detail: string;
        metadata: string;
        url: string;
    }

    const searchForm = document.getElementById("searchForm") as HTMLFormElement;
    const queryInput = document.getElementById("queryInput") as HTMLInputElement;
    const sourceInput = document.getElementById("sourceInput") as HTMLSelectElement;
    const searchBtn = document.getElementById("searchBtn") as HTMLButtonElement;
    const exportBtn = document.getElementById("exportBtn") as HTMLButtonElement;
    const statusEl = document.getElementById("status") as HTMLParagraphElement;
    const resultsEl = document.getElementById("results") as HTMLDivElement;
    const storageKey = "webtech.resources.lastQuery";
    let displayedResources: Resource[] = [];

    // Step 5: HTTP failures do not reject fetch, so check response.ok explicitly.
    async function getJSON<T>(url: string): Promise<T> {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 5000);
        try {
            const response = await fetch(url, { signal: controller.signal });
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            return await response.json() as T;
        } catch (error: unknown) {
            if (controller.signal.aborted) {
                throw new Error("Request timed out after 5 seconds.");
            }
            throw error;
        } finally {
            window.clearTimeout(timer);
        }
    }

    function buildURL(source: "github" | "crossref", query: string): string {
        const encoded = encodeURIComponent(query);
        return source === "github"
            ? `https://api.github.com/search/repositories?q=${encoded}&per_page=6&sort=stars`
            : `https://api.crossref.org/works?query.title=${encoded}&rows=6&select=DOI,title,publisher,published`;
    }

    async function loadRepositories(query: string): Promise<Resource[]> {
        const data = await getJSON<RepositoryResponse>(buildURL("github", query));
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

    async function loadPublications(query: string): Promise<Resource[]> {
        const data = await getJSON<PublicationResponse>(buildURL("crossref", query));
        if (!Array.isArray(data.message?.items)) {
            throw new Error("Invalid Crossref response.");
        }
        return data.message.items.map(item => ({
            source: "Crossref",
            title: item.title?.[0] || "Publicație fără titlu",
            detail: item.publisher || "Editură nespecificată",
            metadata: `Publicat: ${item.published?.["date-parts"]?.[0]?.[0] ?? "an necunoscut"}`,
            url: `https://doi.org/${encodeURIComponent(item.DOI)}`,
        }));
    }

    function setStatus(text: string, state: string): void {
        statusEl.textContent = text;
        statusEl.dataset.state = state;
    }

    function createCard(item: Resource): HTMLElement {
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
        } catch {
            // A malformed URL does not prevent the remaining fields from displaying.
        }
        return card;
    }

    function render(items: Resource[]): void {
        displayedResources = items;
        resultsEl.replaceChildren();
        exportBtn.disabled = items.length === 0;
        items.forEach(item => resultsEl.appendChild(createCard(item)));
        setStatus(items.length ? `Loaded ${items.length} result(s).` : "No results found.",
            items.length ? "loaded" : "empty");
    }

    async function search(): Promise<void> {
        if (searchBtn.disabled) return;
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
            let items: Resource[];
            if (source === "github") {
                items = await loadRepositories(query);
            } else if (source === "crossref") {
                items = await loadPublications(query);
            } else {
                // Bonus: two independent requests run concurrently.
                const [repositories, publications] = await Promise.all([
                    loadRepositories(query), loadPublications(query),
                ]);
                items = [...repositories, ...publications];
            }
            render(items);
            try {
                localStorage.setItem(storageKey, query);
            } catch {
                // Storage may be disabled or full; successful results remain usable.
            }
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : "Unknown error";
            const hint = /HTTP (403|429)/.test(message)
                ? " API rate limit reached. Wait before retrying." : "";
            setStatus(`Load failed: ${message}${hint}`, "error");
        } finally {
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
            if (lastQuery) queryInput.value = lastQuery;
        } catch {
            // Browsing without localStorage still supports searching.
        }
    });

    // Bonus: export exactly the currently displayed results using the Blob API.
    exportBtn.addEventListener("click", () => {
        if (!displayedResources.length) return;
        function escapeCSV(value: string): string {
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
