from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

from django.conf import settings
from django.contrib.staticfiles import finders
from django.test import Client, TestCase
from django.urls import resolve, reverse

from .models import Review


class PageLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = []

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key in ('href', 'src') and value:
                self.urls.append(value)


class PortalTests(TestCase):
    pages = {
        'loadingscreen': ('/', 'loading.html'),
        'login': ('/login/', 'login.html'),
        'home': ('/home/', 'home.html'),
        'register': ('/register/', 'register.html'),
        'universities': ('/universities/', 'universities.html'),
        'chatbot': ('/chatbot/', 'chatbot.html'),
        'galerie': ('/galerie/', 'galerie.html'),
        'resources': ('/resources/', 'resources.html'),
        'submit_review': ('/submit-review/', 'submit_review.html'),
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


class ReviewTests(TestCase):
    def setUp(self):
        self.payload = {'email': 'student@example.com', 'rating': '5', 'comment': 'O comunitate utilă!'}

    def test_create_review_and_display_on_home(self):
        response = self.client.post(reverse('submit_review'), self.payload)
        self.assertRedirects(response, reverse('home'))
        review = Review.objects.get()
        self.assertEqual(review.email, self.payload['email'])
        self.assertEqual(review.rating, 5)
        self.assertIsNotNone(review.date)
        home = self.client.get(reverse('home'))
        self.assertContains(home, self.payload['email'])
        self.assertContains(home, self.payload['comment'])
        self.assertContains(home, '5 / 5')

    def test_empty_home_has_message_and_create_link(self):
        response = self.client.get(reverse('home'))
        self.assertContains(response, 'Încă nu există recenzii.')
        self.assertContains(response, f'href="{reverse("submit_review")}"')

    def test_reviews_are_ordered_newest_first_and_user_text_is_escaped(self):
        first = Review.objects.create(**self.payload)
        second = Review.objects.create(email='new@example.com', rating=4, comment='<script>alert(1)</script>')
        response = self.client.get(reverse('home'))
        self.assertEqual(list(response.context['reviews']), [second, first])
        self.assertContains(response, '&lt;script&gt;alert(1)&lt;/script&gt;')
        self.assertNotContains(response, '<script>alert(1)</script>')

    def test_invalid_submissions_keep_values_and_do_not_create_records(self):
        cases = [('email', 'invalid'), ('rating', '0'), ('rating', '6'), ('rating', 'abc'), ('comment', '   ')]
        for field, value in cases:
            with self.subTest(field=field, value=value):
                payload = {**self.payload, field: value}
                response = self.client.post(reverse('submit_review'), payload)
                self.assertEqual(response.status_code, 200)
                self.assertIn(field, response.context['form'].errors)
                self.assertEqual(response.context['form'].data['email'], payload['email'])
                self.assertFalse(Review.objects.exists())

    def test_create_requires_csrf_token(self):
        client = Client(enforce_csrf_checks=True)
        url = reverse('submit_review')
        self.assertEqual(client.post(url, self.payload).status_code, 403)
        response = client.get(url)
        self.assertContains(response, 'name="csrfmiddlewaretoken"')
        token = client.cookies['csrftoken'].value
        response = client.post(url, {**self.payload, 'csrfmiddlewaretoken': token})
        self.assertRedirects(response, reverse('home'))
        self.assertEqual(Review.objects.count(), 1)

    def test_update_form_is_prefilled_and_updates_same_record(self):
        review = Review.objects.create(**self.payload)
        original_date = review.date
        url = reverse('update_review', args=[review.pk])
        response = self.client.get(url)
        self.assertTemplateUsed(response, 'html/update_review.html')
        self.assertEqual(response.context['form'].initial['email'], review.email)
        self.assertEqual(response.context['form'].initial['rating'], 5)
        self.assertEqual(response.context['form'].initial['comment'], review.comment)
        updated = {'email': 'updated@example.com', 'rating': '2', 'comment': 'Am actualizat recenzia.'}
        self.assertRedirects(self.client.post(url, updated), reverse('home'))
        review.refresh_from_db()
        self.assertEqual(Review.objects.count(), 1)
        self.assertEqual((review.email, review.rating, review.comment), (updated['email'], 2, updated['comment']))
        self.assertEqual(review.date, original_date)
        self.assertContains(self.client.get(reverse('home')), updated['comment'])

    def test_invalid_update_preserves_saved_record_and_shows_errors(self):
        review = Review.objects.create(**self.payload)
        url = reverse('update_review', args=[review.pk])
        response = self.client.post(url, {**self.payload, 'rating': '6', 'comment': 'Unsaved change'})
        self.assertEqual(response.status_code, 200)
        self.assertIn('rating', response.context['form'].errors)
        review.refresh_from_db()
        self.assertEqual(review.comment, self.payload['comment'])
        self.assertEqual(review.rating, 5)

    def test_model_update_helper(self):
        review = Review.objects.create(**self.payload)
        original_date = review.date
        review.update_review('helper@example.com', 3, 'Updated through model method')
        review.refresh_from_db()
        self.assertEqual((review.email, review.rating, review.comment), ('helper@example.com', 3, 'Updated through model method'))
        self.assertEqual(review.date, original_date)

    def test_missing_update_returns_404(self):
        url = reverse('update_review', args=[99999])
        self.assertEqual(self.client.get(url).status_code, 404)
        self.assertEqual(self.client.post(url, self.payload).status_code, 404)

    def test_delete_get_only_confirms_and_post_deletes_only_selected_review(self):
        review = Review.objects.create(**self.payload)
        other = Review.objects.create(email='other@example.com', rating=4, comment='Keep this review')
        url = reverse('delete_review', args=[review.pk])
        response = self.client.get(url)
        self.assertTemplateUsed(response, 'html/delete_review.html')
        self.assertContains(response, review.email)
        self.assertContains(response, review.comment)
        self.assertContains(response, 'Anulează')
        self.assertTrue(Review.objects.filter(pk=review.pk).exists())
        self.assertRedirects(self.client.post(url), reverse('home'))
        self.assertFalse(Review.objects.filter(pk=review.pk).exists())
        self.assertTrue(Review.objects.filter(pk=other.pk).exists())

    def test_missing_delete_returns_404(self):
        url = reverse('delete_review', args=[99999])
        self.assertEqual(self.client.get(url).status_code, 404)
        self.assertEqual(self.client.post(url).status_code, 404)

    def test_model_delete_helper(self):
        review = Review.objects.create(**self.payload)
        pk = review.pk
        review.delete_review()
        self.assertFalse(Review.objects.filter(pk=pk).exists())

    def test_update_and_delete_require_csrf_token(self):
        review = Review.objects.create(**self.payload)
        client = Client(enforce_csrf_checks=True)
        for route in ['update_review', 'delete_review']:
            with self.subTest(route=route):
                url = reverse(route, args=[review.pk])
                self.assertEqual(client.post(url, self.payload).status_code, 403)
                self.assertTrue(Review.objects.filter(pk=review.pk).exists())
                self.assertContains(client.get(url), 'name="csrfmiddlewaretoken"')
                token = client.cookies['csrftoken'].value
                response = client.post(url, {**self.payload, 'csrfmiddlewaretoken': token})
                self.assertRedirects(response, reverse('home'))
        self.assertFalse(Review.objects.exists())

    def test_unsupported_http_methods_do_not_mutate_reviews(self):
        review = Review.objects.create(**self.payload)
        urls = [reverse('submit_review'), reverse('update_review', args=[review.pk]), reverse('delete_review', args=[review.pk])]
        for url in urls:
            with self.subTest(url=url):
                self.assertEqual(self.client.put(url, self.payload).status_code, 405)
                self.assertEqual(self.client.delete(url).status_code, 405)
        review.refresh_from_db()
        self.assertEqual(Review.objects.count(), 1)
        self.assertEqual(review.comment, self.payload['comment'])

    def test_home_actions_and_review_page_assets_resolve(self):
        review = Review.objects.create(**self.payload)
        for name in ['update_review', 'delete_review']:
            url = reverse(name, args=[review.pk])
            self.assertContains(self.client.get(reverse('home')), f'href="{url}"')
            response = self.client.get(url)
            parser = PageLinks()
            parser.feed(response.content.decode())
            for link in parser.urls:
                parts = urlsplit(link)
                if parts.path.startswith(settings.STATIC_URL):
                    self.assertIsNotNone(finders.find(unquote(parts.path[len(settings.STATIC_URL):])))
                elif not parts.scheme and parts.path:
                    resolve(parts.path)
