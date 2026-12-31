from django.db import migrations


def update_coupon_currency_descriptions(apps, schema_editor):
    Coupon = apps.get_model('orders', 'Coupon')
    descriptions = {
        'FIRST50': '50% off up to ₹12 on your first order',
        'ZEST20': '20% off orders above ₹25',
        'FLAT5': 'Flat ₹5 off any order above ₹20',
    }
    for code, description in descriptions.items():
        Coupon.objects.filter(code=code).update(description=description)


def restore_coupon_currency_descriptions(apps, schema_editor):
    Coupon = apps.get_model('orders', 'Coupon')
    descriptions = {
        'FIRST50': '50% off up to $12 on your first order',
        'ZEST20': '20% off orders above $25',
        'FLAT5': 'Flat $5 off any order above $20',
    }
    for code, description in descriptions.items():
        Coupon.objects.filter(code=code).update(description=description)


class Migration(migrations.Migration):

    dependencies = [
        ('orders', '0001_initial'),
    ]

    operations = [
        migrations.RunPython(
            update_coupon_currency_descriptions,
            restore_coupon_currency_descriptions,
        ),
    ]
