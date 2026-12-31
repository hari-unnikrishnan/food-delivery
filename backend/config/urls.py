from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from analytics.db_views import PublicHealthView

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/health/', PublicHealthView.as_view(), name='health-check'),
    path('api/database/', include('analytics.db_urls')),
    path('api/auth/', include('accounts.urls')),
    path('api/restaurants/', include('restaurants.urls')),
    path('api/products/', include('products.urls')),
    path('api/orders/', include('orders.urls')),
    path('api/payments/', include('payments.urls')),
    path('api/delivery/', include('delivery.urls')),
    path('api/analytics/', include('analytics.urls')),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
