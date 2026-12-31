from django.conf import settings
from django.db import models


class RestaurantCategory(models.Model):
    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(max_length=120, unique=True)
    icon = models.CharField(max_length=50, default='utensils')
    description = models.TextField(blank=True)

    class Meta:
        verbose_name_plural = 'Restaurant Categories'
        ordering = ['name']

    def __str__(self):
        return self.name


class Restaurant(models.Model):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='restaurants')
    category = models.ForeignKey(RestaurantCategory, on_delete=models.SET_NULL, null=True, related_name='restaurants')
    name = models.CharField(max_length=150, db_index=True)
    slug = models.SlugField(max_length=170, unique=True)
    description = models.TextField(blank=True)
    cuisine_tags = models.CharField(max_length=255, blank=True, help_text='Comma-separated cuisines')
    address = models.CharField(max_length=255)
    city = models.CharField(max_length=100, db_index=True)
    state = models.CharField(max_length=100, blank=True, db_index=True)
    phone = models.CharField(max_length=25)
    email = models.EmailField(blank=True)
    image_url = models.URLField(blank=True)
    banner_url = models.URLField(blank=True)
    opening_hours = models.JSONField(
        default=dict,
        blank=True,
        help_text='e.g. {"mon": "09:00-23:00", "tue": "09:00-23:00"}',
    )
    is_open = models.BooleanField(default=True, db_index=True)
    is_approved = models.BooleanField(default=True, db_index=True)
    delivery_time_mins = models.PositiveIntegerField(default=25)
    delivery_fee = models.DecimalField(max_digits=6, decimal_places=2, default=2.99)
    min_order_amount = models.DecimalField(max_digits=8, decimal_places=2, default=10.00)
    rating = models.DecimalField(max_digits=3, decimal_places=2, default=4.50, db_index=True)
    total_reviews = models.PositiveIntegerField(default=0)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, default=12.975000)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, default=77.605000)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-rating', 'name']
        indexes = [
            models.Index(fields=['is_open', 'is_approved']),
            models.Index(fields=['city', 'rating']),
        ]

    def __str__(self):
        return self.name
