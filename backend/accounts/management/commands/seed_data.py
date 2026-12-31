from decimal import Decimal
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone
from datetime import timedelta
from accounts.models import Address, CustomerProfile
from delivery.models import DeliveryPartner
from orders.models import Coupon
from products.models import FoodCategory, FoodItem, Inventory
from restaurants.models import Restaurant, RestaurantCategory

User = get_user_model()


class Command(BaseCommand):
    help = 'Seed initial production-style data into the database'

    def handle(self, *args, **options):
        self.stdout.write('Seeding ZestCraft database...')

        # 1. Users for all 4 roles (idempotent; admin created via create_initial_admin)
        from django.core.management import call_command
        call_command('create_initial_admin')

        customer, _ = User.objects.get_or_create(
            username='alex_customer',
            defaults={'email': 'alex@zestcraft.io', 'first_name': 'Alex', 'last_name': 'Mercer', 'role': 'customer', 'phone': '+1 555-0101'},
        )
        if settings.DEBUG:
            customer.set_password('Customer@123')
        else:
            customer.set_unusable_password()
        customer.save()
        CustomerProfile.objects.get_or_create(user=customer, defaults={'preferred_cuisine': 'Artisanal Pizza & Indian', 'loyalty_points': 450})
        Address.objects.get_or_create(
            user=customer,
            label='Home',
            defaults={'street_address': '221B Baker Street', 'apartment': 'Apt 4B', 'city': 'Bengaluru', 'state': 'KA', 'postal_code': '560001', 'is_default': True},
        )
        Address.objects.get_or_create(
            user=customer,
            label='Work',
            defaults={'street_address': '42 Tech Park Avenue', 'apartment': 'Floor 5', 'city': 'Bengaluru', 'state': 'KA', 'postal_code': '560037', 'is_default': False},
        )

        owner1, _ = User.objects.get_or_create(
            username='chef_marco',
            defaults={'email': 'marco@zestcraft.io', 'first_name': 'Marco', 'last_name': 'Rossi', 'role': 'restaurant', 'phone': '+1 555-0202'},
        )
        if settings.DEBUG:
            owner1.set_password('Chef@123')
        else:
            owner1.set_unusable_password()
        owner1.save()

        rider, _ = User.objects.get_or_create(
            username='rider_sam',
            defaults={'email': 'sam@zestcraft.io', 'first_name': 'Sam', 'last_name': 'Vega', 'role': 'delivery', 'phone': '+1 555-0303'},
        )
        if settings.DEBUG:
            rider.set_password('Rider@123')
        else:
            rider.set_unusable_password()
        rider.save()
        DeliveryPartner.objects.get_or_create(
            user=rider,
            defaults={'vehicle_type': 'scooter', 'vehicle_number': 'KA-01-ZC-9021', 'license_number': 'DL-994821', 'is_available': True, 'total_deliveries': 42, 'total_earnings': Decimal('218.50')},
        )

        # 2. Restaurant Categories
        rc_data = [
            ('Artisanal Pizza', 'artisanal-pizza', 'pizza', 'Wood-fired sourdough & Neapolitan pies'),
            ('Royal Indian', 'royal-indian', 'flame', 'Slow-cooked biryanis, tandoor & curries'),
            ('Gourmet Burgers', 'gourmet-burgers', 'sandwich', 'Smashed wagyu & crispy brioche burgers'),
            ('Asian & Sushi', 'asian-sushi', 'fish', 'Hand-rolled sushi, ramen & dim sum'),
            ('Healthy Bowls', 'healthy-bowls', 'salad', 'Farm-fresh grain bowls & cold-pressed'),
            ('Artisan Bakery', 'artisan-bakery', 'croissant', 'Pastries, sourdough & specialty desserts'),
        ]
        rc_map = {}
        for name, slug, icon, desc in rc_data:
            rc, _ = RestaurantCategory.objects.get_or_create(slug=slug, defaults={'name': name, 'icon': icon, 'description': desc})
            rc_map[slug] = rc

        # 3. Food Categories
        fc_data = [
            ('Signature Mains', 'signature-mains', 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&q=80'),
            ('Wood-Fired Pizza', 'wood-fired-pizza', 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=400&q=80'),
            ('Biryani & Rice', 'biryani-rice', 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=400&q=80'),
            ('Smash Burgers', 'smash-burgers', 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&q=80'),
            ('Sushi & Ramen', 'sushi-ramen', 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=400&q=80'),
            ('Desserts & Shakes', 'desserts-shakes', 'https://images.unsplash.com/photo-1551024601-bec78aea704b?w=400&q=80'),
        ]
        fc_map = {}
        for name, slug, img in fc_data:
            fc, _ = FoodCategory.objects.get_or_create(slug=slug, defaults={'name': name, 'image_url': img})
            fc_map[slug] = fc

        # 4. Restaurants
        restaurants_data = [
            {
                'slug': 'saffron-ember-kitchen',
                'name': 'Saffron & Ember Kitchen',
                'cat': 'royal-indian',
                'cuisine_tags': 'North Indian, Biryani, Tandoor',
                'address': '18 Indiranagar 100ft Rd',
                'city': 'Bengaluru',
                'phone': '+1 555-2011',
                'image_url': 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=800&q=80',
                'banner_url': 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&q=80',
                'delivery_time_mins': 24,
                'delivery_fee': Decimal('2.49'),
                'rating': Decimal('4.85'),
                'total_reviews': 312,
                'description': 'Slow-simmered heirloom recipes, charcoal-grilled kebabs, and fragrant saffron biryanis.',
            },
            {
                'slug': 'forno-vivo-pizzeria',
                'name': 'Forno Vivo Pizzeria',
                'cat': 'artisanal-pizza',
                'cuisine_tags': 'Neapolitan Pizza, Pasta, Italian',
                'address': '74 Church Street',
                'city': 'Bengaluru',
                'phone': '+1 555-2012',
                'image_url': 'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?w=800&q=80',
                'banner_url': 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1200&q=80',
                'delivery_time_mins': 20,
                'delivery_fee': Decimal('1.99'),
                'rating': Decimal('4.90'),
                'total_reviews': 428,
                'description': '48-hour fermented sourdough crusts blistered in an oak-fired stone oven.',
            },
            {
                'slug': 'ember-oak-burger-co',
                'name': 'Ember & Oak Burger Co.',
                'cat': 'gourmet-burgers',
                'cuisine_tags': 'Smash Burgers, Fries, Shakes',
                'address': '9 Koramangala 4th Block',
                'city': 'Bengaluru',
                'phone': '+1 555-2013',
                'image_url': 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=800&q=80',
                'banner_url': 'https://images.unsplash.com/photo-1466978913421-dad2ebd01d17?w=1200&q=80',
                'delivery_time_mins': 18,
                'delivery_fee': Decimal('1.49'),
                'rating': Decimal('4.78'),
                'total_reviews': 265,
                'description': 'Double-seared smashed patties, aged cheddar, and toasted potato brioche buns.',
            },
            {
                'slug': 'kyoto-nori-house',
                'name': 'Kyoto Nori House',
                'cat': 'asian-sushi',
                'cuisine_tags': 'Sushi, Ramen, Bao',
                'address': '112 Lavelle Road',
                'city': 'Bengaluru',
                'phone': '+1 555-2014',
                'image_url': 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=800&q=80',
                'banner_url': 'https://images.unsplash.com/photo-1552566626-52f8b828add9?w=1200&q=80',
                'delivery_time_mins': 28,
                'delivery_fee': Decimal('3.49'),
                'rating': Decimal('4.82'),
                'total_reviews': 190,
                'description': 'Precision-cut nigiri, 18-hour tonkotsu broth ramen, and pillowy steamed bao.',
            },
            {
                'slug': 'verdant-harvest-bowls',
                'name': 'Verdant Harvest Bowls',
                'cat': 'healthy-bowls',
                'cuisine_tags': 'Salads, Grain Bowls, Smoothies',
                'address': '55 Sadashivanagar',
                'city': 'Bengaluru',
                'phone': '+1 555-2015',
                'image_url': 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=800&q=80',
                'banner_url': 'https://images.unsplash.com/photo-1498837167922-ddd27525d352?w=1200&q=80',
                'delivery_time_mins': 22,
                'delivery_fee': Decimal('1.99'),
                'rating': Decimal('4.70'),
                'total_reviews': 144,
                'description': 'Chef-crafted superfood bowls with roasted seasonal produce and house dressings.',
            },
            {
                'slug': 'brioche-velvet-bakery',
                'name': 'Brioche & Velvet Bakery',
                'cat': 'artisan-bakery',
                'cuisine_tags': 'Desserts, Pastries, Coffee',
                'address': '31 Jayanagar 3rd Block',
                'city': 'Bengaluru',
                'phone': '+1 555-2016',
                'image_url': 'https://images.unsplash.com/photo-1551024601-bec78aea704b?w=800&q=80',
                'banner_url': 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=1200&q=80',
                'delivery_time_mins': 16,
                'delivery_fee': Decimal('1.49'),
                'rating': Decimal('4.92'),
                'total_reviews': 510,
                'description': 'Laminated butter croissants, Belgian chocolate tarts, and tiramisu.',
            },
        ]
        rest_map = {}
        hours_default = {'mon-fri': '10:00 - 23:00', 'sat-sun': '09:00 - 23:30'}
        for r in restaurants_data:
            obj, _ = Restaurant.objects.get_or_create(
                slug=r['slug'],
                defaults={
                    'owner': owner1,
                    'category': rc_map[r['cat']],
                    'name': r['name'],
                    'cuisine_tags': r['cuisine_tags'],
                    'address': r['address'],
                    'city': r['city'],
                    'phone': r['phone'],
                    'email': f"{r['slug']}@zestcraft.io",
                    'image_url': r['image_url'],
                    'banner_url': r['banner_url'],
                    'delivery_time_mins': r['delivery_time_mins'],
                    'delivery_fee': r['delivery_fee'],
                    'rating': r['rating'],
                    'total_reviews': r['total_reviews'],
                    'description': r['description'],
                    'opening_hours': hours_default,
                },
            )
            rest_map[r['slug']] = obj

        # 5. Food Items
        foods = [
            ('saffron-ember-kitchen', 'biryani-rice', 'Royal Hyderabadi Dum Biryani', Decimal('15.99'), Decimal('13.49'), False, True, 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=600&q=80', 'Aged basmati rice slow-cooked with saffron, caramelized onions, and tender spiced chicken.'),
            ('saffron-ember-kitchen', 'signature-mains', 'Smoked Butter Chicken', Decimal('14.50'), None, False, True, 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=600&q=80', 'Charcoal-grilled tikka simmered in velvety tomato-fenugreek makhani gravy.'),
            ('saffron-ember-kitchen', 'signature-mains', 'Paneer Tikka Masala', Decimal('12.99'), Decimal('11.49'), True, False, 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=600&q=80', 'Tandoor-charred cottage cheese cubes in spiced onion-tomato masala.'),
            ('forno-vivo-pizzeria', 'wood-fired-pizza', 'Truffle Burrata Margherita', Decimal('16.99'), Decimal('14.99'), True, True, 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=600&q=80', 'San Marzano tomatoes, creamy burrata, fresh basil, and black truffle oil.'),
            ('forno-vivo-pizzeria', 'wood-fired-pizza', 'Diavola Pepperoni Pie', Decimal('17.50'), None, False, True, 'https://images.unsplash.com/photo-1628840042765-356cda07504e?w=600&q=80', 'Crispy cupped pepperoni, fior di latte, chili honey drizzle.'),
            ('forno-vivo-pizzeria', 'wood-fired-pizza', 'Wild Mushroom Bianca', Decimal('15.50'), None, True, False, 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=600&q=80', 'Roasted cremini & oyster mushrooms, garlic cream, thyme, and parmesan.'),
            ('ember-oak-burger-co', 'smash-burgers', 'Double Ember Smash Burger', Decimal('13.99'), Decimal('11.99'), False, True, 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&q=80', 'Two crispy-edged beef patties, melted cheddar, house pickles, and smoky sauce.'),
            ('ember-oak-burger-co', 'smash-burgers', 'Crispy Truffle Chicken Brioche', Decimal('12.49'), None, False, False, 'https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=600&q=80', 'Buttermilk fried chicken thigh, slaw, and garlic aioli on toasted brioche.'),
            ('ember-oak-burger-co', 'smash-burgers', 'Plant-Based Avocado Melt', Decimal('12.99'), None, True, False, 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=600&q=80', 'Grilled plant patty, smashed avocado, pickled red onion, and vegan cheddar.'),
            ('kyoto-nori-house', 'sushi-ramen', 'Dragon Salmon Roll (8 pcs)', Decimal('16.00'), Decimal('13.99'), False, True, 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=600&q=80', 'Torched Atlantic salmon, avocado, cucumber, and yuzu-miso glaze.'),
            ('kyoto-nori-house', 'sushi-ramen', 'Spicy Miso Tonkotsu Ramen', Decimal('15.49'), None, False, True, 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=600&q=80', 'Rich pork bone broth, ajitama soft egg, charred chashu, and bamboo shoots.'),
            ('kyoto-nori-house', 'sushi-ramen', 'Crispy Tofu Teriyaki Bao', Decimal('10.99'), None, True, False, 'https://images.unsplash.com/photo-1563245372-f21724e3856d?w=600&q=80', 'Steamed lotus-leaf buns stuffed with glazed crispy tofu and pickled daikon.'),
            ('verdant-harvest-bowls', 'signature-mains', 'Mediterranean Falafel Quinoa Bowl', Decimal('12.50'), Decimal('10.99'), True, True, 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&q=80', 'Herb falafel, tri-color quinoa, hummus, Kalamata olives, and lemon tahini.'),
            ('verdant-harvest-bowls', 'signature-mains', 'Chipotle Grilled Chicken Bowl', Decimal('13.99'), None, False, False, 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&q=80', 'Roasted sweet potato, black beans, avocado, and chipotle lime chicken.'),
            ('brioche-velvet-bakery', 'desserts-shakes', 'Belgian Dark Chocolate Tart', Decimal('8.99'), Decimal('7.49'), True, True, 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=600&q=80', '70% single-origin dark chocolate ganache in a crisp cocoa sable shell.'),
            ('brioche-velvet-bakery', 'desserts-shakes', 'Classic Espresso Tiramisu', Decimal('9.49'), None, True, True, 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=600&q=80', 'Mascarpone zabaglione layered with espresso-soaked savoiardi.'),
        ]
        for rest_slug, cat_slug, name, price, disc, is_veg, featured, img, desc in foods:
            slug = f"{rest_slug[:8]}-{name.lower().replace(' ', '-').replace('(', '').replace(')', '')}"
            food_obj, _ = FoodItem.objects.get_or_create(
                slug=slug,
                defaults={
                    'restaurant': rest_map[rest_slug],
                    'category': fc_map[cat_slug],
                    'name': name,
                    'price': price,
                    'discount_price': disc,
                    'is_veg': is_veg,
                    'is_featured': featured,
                    'image_url': img,
                    'description': desc,
                    'stock_quantity': 40,
                    'rating': Decimal('4.80'),
                    'total_reviews': 38,
                },
            )
            Inventory.objects.get_or_create(
                food_item=food_obj,
                defaults={'quantity_available': food_obj.stock_quantity, 'reorder_level': 10, 'unit': 'portions'},
            )

        # 6. Coupons
        coupons = [
            ('FIRST50', '50% off up to ₹12 on your first order', 'percent', Decimal('50'), Decimal('15'), Decimal('12')),
            ('ZEST20', '20% off orders above ₹25', 'percent', Decimal('20'), Decimal('25'), Decimal('15')),
            ('FLAT5', 'Flat ₹5 off any order above ₹20', 'flat', Decimal('5'), Decimal('20'), None),
        ]
        for code, desc, dtype, val, min_ord, max_d in coupons:
            Coupon.objects.get_or_create(
                code=code,
                defaults={
                    'description': desc,
                    'discount_type': dtype,
                    'discount_value': val,
                    'min_order_amount': min_ord,
                    'max_discount': max_d,
                    'valid_until': timezone.now() + timedelta(days=180),
                    'is_active': True,
                },
            )

        self.stdout.write(self.style.SUCCESS('Seeded ZestCraft database successfully!'))
