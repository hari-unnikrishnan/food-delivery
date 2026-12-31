from rest_framework import serializers
from .models import Payment


class PaymentSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source='order.order_number', read_only=True)
    username = serializers.CharField(source='user.username', read_only=True)

    class Meta:
        model = Payment
        fields = [
            'id', 'order', 'order_number', 'user', 'username',
            'amount', 'currency', 'method', 'status',
            'transaction_id', 'gateway_response', 'created_at',
        ]
        read_only_fields = ['id', 'transaction_id', 'created_at']
