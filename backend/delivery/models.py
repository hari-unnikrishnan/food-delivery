from django.conf import settings
from django.db import models
from orders.models import Order


class DeliveryPartner(models.Model):
    VEHICLE_CHOICES = (
        ('bike', 'Motorbike'),
        ('scooter', 'Electric Scooter'),
        ('bicycle', 'Bicycle'),
        ('car', 'Car'),
    )
    GENDER_CHOICES = (
        ('male', 'Male'),
        ('female', 'Female'),
        ('other', 'Other'),
    )
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='delivery_profile')
    gender = models.CharField(max_length=12, choices=GENDER_CHOICES, default='male')
    vehicle_type = models.CharField(max_length=20, choices=VEHICLE_CHOICES, default='scooter')
    vehicle_number = models.CharField(max_length=32, blank=True)
    license_number = models.CharField(max_length=50, blank=True)
    is_available = models.BooleanField(default=True, db_index=True)
    is_approved = models.BooleanField(default=True)
    current_lat = models.DecimalField(max_digits=9, decimal_places=6, default=12.971599)
    current_lng = models.DecimalField(max_digits=9, decimal_places=6, default=77.594563)
    total_deliveries = models.PositiveIntegerField(default=0)
    total_earnings = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    rating = models.DecimalField(max_digits=3, decimal_places=2, default=4.90)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Rider: {self.user.username} ({self.vehicle_type})"


class DeliveryAssignment(models.Model):
    STATUS_CHOICES = (
        ('pending', 'Available'),
        ('accepted', 'Accepted'),
        ('picked_up', 'Picked Up'),
        ('in_transit', 'In Transit'),
        ('delivered', 'Delivered'),
        ('cancelled', 'Cancelled'),
    )
    TRACKING_MODE_CHOICES = (
        ('simulated', 'Simulated Route'),
        ('gps', 'Live Device GPS'),
    )
    order = models.OneToOneField(Order, on_delete=models.CASCADE, related_name='delivery_assignment')
    partner = models.ForeignKey(
        DeliveryPartner, on_delete=models.SET_NULL, null=True, blank=True, related_name='assignments'
    )
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending', db_index=True)
    pickup_time = models.DateTimeField(null=True, blank=True)
    delivery_time = models.DateTimeField(null=True, blank=True)
    delivery_fee_earned = models.DecimalField(max_digits=8, decimal_places=2, default=3.50)
    tracking_mode = models.CharField(max_length=20, choices=TRACKING_MODE_CHOICES, default='simulated')
    current_lat = models.DecimalField(max_digits=9, decimal_places=6, default=12.975000)
    current_lng = models.DecimalField(max_digits=9, decimal_places=6, default=77.605000)
    route_progress = models.PositiveSmallIntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']

    def __str__(self):
        return f"Delivery for {self.order.order_number} ({self.status})"
