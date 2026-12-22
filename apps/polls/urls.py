from django.urls import path

from .views import PollCloseView, PollListView, PollView, PollVoteView

urlpatterns = [
    path('polls/', PollListView.as_view(), name='polls'),
    path('polls/<int:pk>/', PollView.as_view(), name='poll'),
    path('polls/<int:pk>/vote/', PollVoteView.as_view(), name='poll-vote'),
    path('polls/<int:pk>/close/', PollCloseView.as_view(), name='poll-close'),
]
