from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import DashboardAnalyticsView, NotificationViewSet

router = DefaultRouter()
router.register('notifications', NotificationViewSet, basename='notification')

urlpatterns = [
    path('dashboard/', DashboardAnalyticsView.as_view(), name='dashboard-analytics'),
    path('', include(router.urls)),
]
