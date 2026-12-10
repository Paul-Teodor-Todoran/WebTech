from django import forms

from .models import Review


class ReviewForm(forms.ModelForm):
    class Meta:
        model = Review
        fields = ['email', 'rating', 'comment']
        labels = {
            'email': 'Email',
            'rating': 'Notă (1–5)',
            'comment': 'Comentariu',
        }
        widgets = {
            'email': forms.EmailInput(attrs={'autocomplete': 'email'}),
            'comment': forms.Textarea(attrs={'rows': 5}),
        }
