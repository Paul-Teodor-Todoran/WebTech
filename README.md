# Web Technologies - Labs 8 and 9

The existing community portal is now served by Django. The project is `demo`,
and the application is `myapp`, matching the lab handout.

## Run locally (PowerShell)

Python 3.12 or newer is required. From the repository root:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe demo/manage.py migrate
.\.venv\Scripts\python.exe demo/manage.py runserver
```

Open http://127.0.0.1:8000/. The loading page redirects to `/login/` after two
seconds. Stop the server with Ctrl+C.

The login still performs the original JavaScript validation and then opens the
home page. Registration is the original form. This lab introduces Django routing
and templates; user authentication and account persistence are not implemented.
The universities table continues to use its existing external data sources.

## Lab steps completed

0. Verified Python; installed and verified Django in `.venv`.
1. Created the `demo` project using `django startproject`.
2. Created the `myapp` application using `manage.py startapp`.
3. Registered `myapp` in `INSTALLED_APPS`.
4. Included `myapp.urls` at the root and kept `/admin/`.
5. Initially created the `hello world` view.
6. Initially mapped `/` to that view.
7. Started the development server.
8. Requested `/` and verified the `hello world` response before continuing.
9. Added named routes for every existing page (listed below).
10. Moved the HTML pages into `demo/myapp/templates/html/`.
11. Moved CSS, JS, MEDIA, and TypeScript into `demo/myapp/static/`.
12. Replaced the initial view with a template view for each page.
13. Configured static discovery, collection, and separate uploaded-media storage.
14. Added DEBUG-only static and media URL helpers to the project URL configuration.
15. Converted and rendered each HTML page individually, replacing asset paths with
    `{% static %}` and navigation with `{% url %}`. Also updated the loading
    redirect, JavaScript login redirect, and dynamic gallery image paths.
16. Checked the final application with the development server and regression tests.

| URL | Route name | Template |
| --- | --- | --- |
| `/` | `loadingscreen` | `html/loading.html` |
| `/login/` | `login` | `html/login.html` |
| `/home/` | `home` | `html/home.html` |
| `/register/` | `register` | `html/register.html` |
| `/universities/` | `universities` | `html/universities.html` |
| `/chatbot/` | `chatbot` | `html/chatbot.html` |
| `/galerie/` | `galerie` | `html/galerie.html` |
| `/admin/` | `admin:index` | Django admin |

The handout also mentions `myblog` and `loadingscreen.html`; this implementation
uses the actual project name `demo` and the existing page filename `loading.html`.
App static files are discovered automatically. `demo/static/` is available for
project-wide assets, as specified by `STATICFILES_DIRS` in the handout.
`demo/staticfiles/` is the collection destination; `demo/media/` is reserved for
user uploads. The existing MEDIA images are static assets.

## Validation and TypeScript

```powershell
.\.venv\Scripts\python.exe demo/manage.py check
.\.venv\Scripts\python.exe demo/manage.py test myapp
.\.venv\Scripts\python.exe demo/manage.py collectstatic --noinput
npm run build:ts
```

Install the JavaScript development dependency with `npm ci` if needed. TypeScript
sources and compiled JavaScript both remain in `demo/myapp/static/`.
Local environments, the SQLite database, generated static collections, uploads,
and temporary files are ignored by Git.

## Lab 9 - project and research resources

Open http://127.0.0.1:8000/resources/ or use the **Resurse** link on any existing
page. Search a topic such as `web accessibility`, `django`, or `machine learning`.
Choose GitHub, Crossref, or both. Each source returns at most six results.
The home page's technology card also opens the resources page.

These APIs relate to the portal's student community: GitHub supplies project
examples and Crossref supplies scholarly publications. They were selected instead
of the predefined APIs in the handout. Only public, unauthenticated GET requests
are used, with HTTPS and no API key.

### API evaluation (10 December 2026)

| API | Example endpoint | Observed status | Observed CORS header |
| --- | --- | --- | --- |
| GitHub | `https://api.github.com/search/repositories?q=django&per_page=6&sort=stars` | 200 | `Access-Control-Allow-Origin: *` |
| Crossref | `https://api.crossref.org/works?query.title=django&rows=6&select=DOI,title,publisher,published` | 200 | `Access-Control-Allow-Origin: *` |

The requests were checked directly with an `Origin: http://127.0.0.1:8000`
header and no credentials. Actual JSON responses were inspected to define the
interfaces. The API Cards at the top of `demo/myapp/static/TS/resources.ts`
record the endpoints, methods, status codes, CORS headers, and fields used.

The [public-apis directory](https://github.com/public-apis/public-apis) lists
Crossref with no authentication but unknown CORS, and GitHub with OAuth generally.
The selected endpoints were checked independently: both return HTTP 200 without
authentication and allow cross-origin requests. GitHub's authentication label
does not apply to its public repository search endpoint.

Primary documentation:

- [GitHub repository search](https://docs.github.com/en/rest/search/search#search-repositories)
- [GitHub CORS support](https://docs.github.com/en/rest/using-the-rest-api/using-cors-and-jsonp-to-make-cross-origin-requests)
- [GitHub rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)
- [Crossref REST API](https://www.crossref.org/documentation/retrieve-metadata/rest-api/)
- [Crossref public access](https://www.crossref.org/documentation/retrieve-metadata/rest-api/access-and-authentication/)

### Lab 9 steps

0. Added `resources.html`, `resources_style.css`, `resources.ts`, and compiled
   `resources.js` in the exact template/static folders requested.
1. Evaluated the APIs above and added API Card comments.
2. Defined interfaces for only the response fields used.
3. Added a labeled search form, live status area, and results container.
4. Styled responsive result cards and all search/status states.
5. Added generic `getJSON<T>`, `response.ok` checks, an AbortController timeout of
   5000ms, and timer cleanup in `finally`.
6. Rendered all API text using `createElement` and `textContent`; no API data is
   inserted as HTML. Links are limited to known HTTPS destinations.
7. Built encoded request URLs, blocked duplicate submissions, and disabled the
   search button during requests. The button is restored after success or failure.
8. Saved successful search terms under `webtech.resources.lastQuery` and restored
   them on DOMContentLoaded. Storage restrictions do not break searching.
9. Compiled with `npm run build:ts`, including `--strict`.
10. Added the `/resources/` route, `resources` view, Django URL/static tags, and
    links from all seven existing pages.
11. Added automated DOM tests for every required failure case, plus recovery,
    concurrent requests, safe text rendering, storage restrictions, and export.
12. Completed both bonuses: `Promise.all` combines independent API requests;
    CSV export uses Blob and includes exactly the displayed results.

When searching both sources, both must succeed before results are displayed.
If one is unavailable, choose the other in the source selector. There are no
automatic retries or automatic requests on page load. HTTP 403/429 includes a
rate-limit hint; wait before retrying. Crossref searches metadata, so results are
not limited to freely accessible full-text articles.

### Test commands and error cases

Install the JavaScript test dependencies with `npm ci` (Node.js 22.13+ or 24+).
Then run from the repository root:

```powershell
npm run build:ts
.\.venv\Scripts\python.exe demo/manage.py test myapp
npm run test:ui
```

`npm test` runs both test suites when the Python virtual environment is activated.
The DOM tests use jsdom and mocked HTTP responses so rate limits and outages do
not make the regression suite unreliable. They execute the compiled page script.

| Scenario | Verified behavior |
| --- | --- |
| Request pending | `Loading...`, search disabled, results marked busy |
| Success | `Loaded N result(s).`, cards rendered, search term saved |
| Empty result arrays | `No results found.`, no cards, CSV disabled |
| Network rejection | `Load failed: ...`, search re-enabled; retry succeeds |
| HTTP 404 response | `Load failed: HTTP 404` even when fetch resolves |
| Five-second timeout | Request aborted; `Load failed: Request timed out after 5 seconds.` |
| HTTP 403/429 | Error includes a rate-limit hint |

For the handout's manual DevTools checks, open `/resources/`, press F12, select
Network, and submit a search. Inspect each GET request, status, response JSON, and
`Access-Control-Allow-Origin` header. Use Offline to simulate a network failure.
For a reproducible 404 or empty response, override a response or intercept the
request; for a timeout, delay it beyond five seconds. Slow 3G by itself does not
guarantee that a small JSON response will exceed five seconds.

Browser automation was unavailable in this environment, so manual visual/DevTools
checks remain unverified. Live endpoint/header checks and the automated HTTP/DOM
scenarios above passed. A final integration check loaded the actual Django page
and compiled script, searched both live APIs for `web accessibility`, rendered
12 cards from GitHub and Crossref, and saved the query. These checks do not replace
a manual visual inspection.
