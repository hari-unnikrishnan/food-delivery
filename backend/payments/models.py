import uuid
from django.conf import settings
from django.db import models
from orders.models import Order


class Payment(models.Model):
    METHOD_CHOICES = (
        ('gpay', 'Google Pay (UPI)'),
        ('upi_qr', 'UPI QR Code'),
        ('upi_direct', 'Direct UPI QR (Manual Verification)'),
        ('card', 'RuPay / Visa / Mastercard (Sandbox)'),
        ('cod', 'Cash on Delivery'),
        ('sandbox_card', 'Sandbox Card'),
        ('upi_sandbox', 'Sandbox UPI'),
    )
    STATUS_CHOICES = (
        ('pending', 'Pending'),
        ('completed', 'Completed'),
        ('failed', 'Failed'),
        ('refund_pending', 'Refund Pending'),
        ('refunded', 'Refunded'),
    )
    order = models.OneToOneField(Order, on_delete=models.CASCADE, related_name='payment')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='payments')
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=10, default='INR')
    method = models.CharField(max_length=20, choices=METHOD_CHOICES, default='sandbox_card')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending', db_index=True)
    transaction_id = models.CharField(max_length=64, unique=True, editable=False)
    gateway_response = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def save(self, *args, **kwargs):
        if not self.transaction_id:
            self.transaction_id = f"TXN-{uuid.uuid4().hex[:12].upper()}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.transaction_id} - {self.status}"


class Transaction(models.Model):
    TYPE_CHOICES = (
        ('charge', 'Customer Charge'),
        ('refund', 'Customer Refund'),
        ('payout', 'Partner Payout'),
    )
    payment = models.ForeignKey(Payment, on_delete=models.CASCADE, related_name='transactions')
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='transactions')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='transactions')
    transaction_type = models.CharField(max_length=20, choices=TYPE_CHOICES, default='charge', db_index=True)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=10, default='INR')
    status = models.CharField(max_length=20, default='completed', db_index=True)
    reference_id = models.CharField(max_length=64, unique=True, editable=False)
    notes = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'transactions'
        ordering = ['-created_at']

    def save(self, *args, **kwargs):
        if not self.reference_id:
            self.reference_id = f"LEDGER-{uuid.uuid4().hex[:10].upper()}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.reference_id} ({self.transaction_type}: ₹{self.amount})"
