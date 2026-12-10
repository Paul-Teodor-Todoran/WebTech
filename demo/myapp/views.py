from django.shortcuts import get_object_or_404, redirect, render
from django.views.decorators.http import require_http_methods

from .forms import ReviewForm
from .models import Review


def home(request):
    reviews = Review.objects.all().order_by('-date', '-pk')
    return render(request, 'html/home.html', {'reviews': reviews})


def loadingscreen(request):
    return render(request, 'html/loading.html')


def login(request):
    return render(request, 'html/login.html')


def register(request):
    return render(request, 'html/register.html')


def universities(request):
    return render(request, 'html/universities.html')


def chatbot(request):
    return render(request, 'html/chatbot.html')


def galerie(request):
    return render(request, 'html/galerie.html')


def resources(request):
    return render(request, 'html/resources.html')


@require_http_methods(['GET', 'POST'])
def submit_review(request):
    if request.method == 'POST':
        form = ReviewForm(request.POST)
        if form.is_valid():
            form.save()
            return redirect('home')
    else:
        form = ReviewForm()
    return render(request, 'html/submit_review.html', {'form': form})


@require_http_methods(['GET', 'POST'])
def update_review(request, review_id):
    review = get_object_or_404(Review, pk=review_id)
    if request.method == 'POST':
        form = ReviewForm(request.POST, instance=review)
        if form.is_valid():
            form.save()
            return redirect('home')
    else:
        form = ReviewForm(instance=review)
    return render(request, 'html/update_review.html', {'form': form, 'review': review})


@require_http_methods(['GET', 'POST'])
def delete_review(request, review_id):
    review = get_object_or_404(Review, pk=review_id)
    if request.method == 'POST':
        review.delete_review()
        return redirect('home')
    return render(request, 'html/delete_review.html', {'review': review})
