from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import DeliveryAssignmentViewSet, DeliveryPartnerViewSet, TrackOrderView

router = DefaultRouter()
router.register('partners', DeliveryPartnerViewSet, basename='delivery-partner')
router.register('assignments', DeliveryAssignmentViewSet, basename='delivery-assignment')

urlpatterns = [
    path('track/<int:order_id>/', TrackOrderView.as_view(), name='track-order'),
    path('', include(router.urls)),
]
