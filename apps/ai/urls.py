from django.urls import path
from .views import AISuggestTasksView, AITaskSummaryView, AIWritingAssistantView, AIWorkspaceInsightsView, AIChatView, AIGuideChatView

urlpatterns = [
    path('', AISuggestTasksView.as_view(), name='ai-suggest'),
    path('summary/', AITaskSummaryView.as_view(), name='ai-summary'),
    path('write/', AIWritingAssistantView.as_view(), name='ai-write'),
    path('insights/', AIWorkspaceInsightsView.as_view(), name='ai-insights'),
    path('chat/', AIChatView.as_view(), name='ai-chat'),
    path('guide-chat/', AIGuideChatView.as_view(), name='ai-guide-chat'),
]
