# Web Technologies - Lab 8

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
