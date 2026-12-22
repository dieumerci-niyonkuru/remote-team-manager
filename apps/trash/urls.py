from django.urls import path

from .views import TrashDeleteView, TrashEmptyView, TrashListView, TrashRestoreView

urlpatterns = [
    path('trash/', TrashListView.as_view(), name='trash'),
    path('trash/restore/', TrashRestoreView.as_view(), name='trash-restore'),
    path('trash/delete/', TrashDeleteView.as_view(), name='trash-delete'),
    path('trash/empty/', TrashEmptyView.as_view(), name='trash-empty'),
]
