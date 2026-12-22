from django.urls import path

from .views import SurveyCloseView, SurveyListView, SurveyReopenView, SurveyRespondView, SurveyView

urlpatterns = [
    path('surveys/', SurveyListView.as_view(), name='surveys'),
    path('surveys/<int:pk>/', SurveyView.as_view(), name='survey'),
    path('surveys/<int:pk>/respond/', SurveyRespondView.as_view(), name='survey-respond'),
    path('surveys/<int:pk>/close/', SurveyCloseView.as_view(), name='survey-close'),
    path('surveys/<int:pk>/reopen/', SurveyReopenView.as_view(), name='survey-reopen'),
]
