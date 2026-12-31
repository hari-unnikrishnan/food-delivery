from django.db import models
from restaurants.models import Restaurant


class FoodCategory(models.Model):
    restaurant = models.ForeignKey(
        Restaurant, on_delete=models.CASCADE, null=True, blank=True, related_name='food_categories'
    )
    name = models.CharField(max_length=100, db_index=True)
    slug = models.SlugField(max_length=120, unique=True)
    image_url = models.URLField(blank=True)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        verbose_name_plural = 'Food Categories'
        ordering = ['name']

    def __str__(self):
        return self.name


class FoodItem(models.Model):
    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name='food_items')
    category = models.ForeignKey(FoodCategory, on_delete=models.SET_NULL, null=True, related_name='food_items')
    name = models.CharField(max_length=160, db_index=True)
    slug = models.SlugField(max_length=180, unique=True)
    description = models.TextField(blank=True)
    price = models.DecimalField(max_digits=8, decimal_places=2, db_index=True)
    discount_price = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    image_url = models.URLField(blank=True)
    is_veg = models.BooleanField(default=False, db_index=True)
    is_available = models.BooleanField(default=True, db_index=True)
    is_featured = models.BooleanField(default=False)
    stock_quantity = models.PositiveIntegerField(default=50)
    prep_time_mins = models.PositiveIntegerField(default=15)
    calories = models.PositiveIntegerField(default=420)
    rating = models.DecimalField(max_digits=3, decimal_places=2, default=4.50, db_index=True)
    total_reviews = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-is_featured', '-rating', 'name']
        indexes = [
            models.Index(fields=['restaurant', 'is_available']),
            models.Index(fields=['category', 'price']),
        ]

    @property
    def effective_price(self):
        if self.discount_price is not None and self.discount_price < self.price:
            return self.discount_price
        return self.price

    def __str__(self):
        return f"{self.name} ({self.restaurant.name})"


class FoodImage(models.Model):
    food_item = models.ForeignKey(FoodItem, on_delete=models.CASCADE, related_name='images')
    image_url = models.URLField()
    alt_text = models.CharField(max_length=150, blank=True)
    is_primary = models.BooleanField(default=False)

    def __str__(self):
        return f"Image for {self.food_item.name}"


class Inventory(models.Model):
    food_item = models.OneToOneField(FoodItem, on_delete=models.CASCADE, related_name='inventory')
    quantity_available = models.PositiveIntegerField(default=50)
    reorder_level = models.PositiveIntegerField(default=10)
    unit = models.CharField(max_length=30, default='portions')
    last_restocked_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'inventory'
        verbose_name_plural = 'Inventory'

    def __str__(self):
        return f"{self.food_item.name}: {self.quantity_available} {self.unit}"
