from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

from django.conf import settings
from django.contrib.staticfiles import finders
from django.test import SimpleTestCase
from django.urls import resolve, reverse


class PageLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = []

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key in ('href', 'src') and value:
                self.urls.append(value)


class PortalTests(SimpleTestCase):
    pages = {
        'loadingscreen': ('/', 'loading.html'),
        'login': ('/login/', 'login.html'),
        'home': ('/home/', 'home.html'),
        'register': ('/register/', 'register.html'),
        'universities': ('/universities/', 'universities.html'),
        'chatbot': ('/chatbot/', 'chatbot.html'),
        'galerie': ('/galerie/', 'galerie.html'),
        'resources': ('/resources/', 'resources.html'),
    }

    def test_all_pages_render_and_local_links_resolve(self):
        for name, (url, template) in self.pages.items():
            with self.subTest(page=name):
                self.assertEqual(reverse(name), url)
                response = self.client.get(url)
                self.assertEqual(response.status_code, 200)
                self.assertTemplateUsed(response, f'html/{template}')
                html = response.content.decode()
                self.assertNotIn('{%', html)
                self.assertNotIn('../', html)
                self.assertContains(response, f'href="{reverse("resources")}"')
                parser = PageLinks()
                parser.feed(html)
                for link in parser.urls:
                    parts = urlsplit(link)
                    if parts.scheme or parts.netloc or not parts.path:
                        continue
                    if parts.path.startswith(settings.STATIC_URL):
                        asset = unquote(parts.path[len(settings.STATIC_URL):])
                        self.assertIsNotNone(finders.find(asset), link)
                    else:
                        self.assertTrue(parts.path.startswith('/'), link)
                        resolve(parts.path)

    def test_loading_redirect_uses_login_route(self):
        response = self.client.get(reverse('loadingscreen'))
        self.assertContains(response, f'content="2; url={reverse("login")}"')

    def test_login_redirect_is_passed_to_javascript(self):
        response = self.client.get(reverse('login'))
        self.assertContains(response, f'data-home-url="{reverse("home")}"')

    def test_gallery_dynamic_images_are_available(self):
        response = self.client.get(reverse('galerie'))
        self.assertContains(response, f'data-media-url="{settings.STATIC_URL}MEDIA/"')
        for image in ('UVT.jpg', 'UBB.jpg', 'UPB.jpeg', 'UPT.jpg'):
            self.assertIsNotNone(finders.find(f'MEDIA/{image}'))

    def test_admin_route_is_registered(self):
        self.assertEqual(reverse('admin:index'), '/admin/')

    def test_static_and_media_have_separate_roots(self):
        self.assertNotEqual(settings.STATIC_ROOT, settings.MEDIA_ROOT)
        self.assertNotEqual(settings.STATIC_URL, settings.MEDIA_URL)
        for directory in settings.STATICFILES_DIRS:
            self.assertTrue(Path(directory).is_dir())
