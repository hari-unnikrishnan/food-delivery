export const FRONTEND_CATALOG_DEMO = true;

export const DEMO_RESTAURANT_CATEGORIES = [
  { id: 1, name: 'Artisanal Pizza', slug: 'artisanal-pizza', icon: 'pizza', description: 'Wood-fired sourdough & Neapolitan pies' },
  { id: 2, name: 'Royal Indian', slug: 'royal-indian', icon: 'flame', description: 'Slow-cooked biryanis, tandoor & curries' },
  { id: 3, name: 'Gourmet Burgers', slug: 'gourmet-burgers', icon: 'sandwich', description: 'Smashed burgers, fries & shakes' },
  { id: 4, name: 'Asian & Sushi', slug: 'asian-sushi', icon: 'fish', description: 'Hand-rolled sushi, ramen & dim sum' },
  { id: 5, name: 'Healthy Bowls', slug: 'healthy-bowls', icon: 'salad', description: 'Farm-fresh grain bowls & cold-pressed drinks' },
  { id: 6, name: 'Artisan Bakery', slug: 'artisan-bakery', icon: 'croissant', description: 'Pastries, sourdough & specialty desserts' },
];

export const DEMO_FOOD_CATEGORIES = [
  { id: 1, name: 'Signature Mains', slug: 'signature-mains', image_url: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&q=80', description: 'Chef-crafted favorites' },
  { id: 2, name: 'Wood-Fired Pizza', slug: 'wood-fired-pizza', image_url: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=400&q=80', description: 'Sourdough pizzas from the oven' },
  { id: 3, name: 'Biryani & Rice', slug: 'biryani-rice', image_url: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=400&q=80', description: 'Fragrant rice and slow-cooked biryani' },
  { id: 4, name: 'Smash Burgers', slug: 'smash-burgers', image_url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&q=80', description: 'Smashed burgers and crispy fries' },
  { id: 5, name: 'Sushi & Ramen', slug: 'sushi-ramen', image_url: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=400&q=80', description: 'Sushi rolls, ramen and bao' },
  { id: 6, name: 'Desserts & Shakes', slug: 'desserts-shakes', image_url: 'https://images.unsplash.com/photo-1551024601-bec78aea704b?w=400&q=80', description: 'Bakery treats and desserts' },
];

const restaurantRows = [
  ['Saffron & Ember Kitchen', 'saffron-ember-kitchen', 2, 'North Indian, Biryani, Tandoor', '18 Indiranagar 100ft Rd', '+1 555-2011', '1585937421612-70a008356fbe', '1517248135467-4c7edcad34c4', 24, '2.49', '4.85', 312, 'Slow-simmered heirloom recipes, charcoal-grilled kebabs, and fragrant saffron biryanis.'],
  ['Forno Vivo Pizzeria', 'forno-vivo-pizzeria', 1, 'Neapolitan Pizza, Pasta, Italian', '74 Church Street', '+1 555-2012', '1604382354936-07c5d9983bd3', '1555396273-367ea4eb4db5', 20, '1.99', '4.90', 428, '48-hour fermented sourdough crusts blistered in an oak-fired stone oven.'],
  ['Ember & Oak Burger Co.', 'ember-oak-burger-co', 3, 'Smash Burgers, Fries, Shakes', '9 Koramangala 4th Block', '+1 555-2013', '1550547660-d9450f859349', '1466978913421-dad2ebd01d17', 18, '1.49', '4.78', 265, 'Double-seared smashed patties, aged cheddar, and toasted potato brioche buns.'],
  ['Kyoto Nori House', 'kyoto-nori-house', 4, 'Sushi, Ramen, Bao', '112 Lavelle Road', '+1 555-2014', '1579871494447-9811cf80d66c', '1552566626-52f8b828add9', 28, '3.49', '4.82', 190, 'Precision-cut nigiri, 18-hour tonkotsu broth ramen, and pillowy steamed bao.'],
  ['Verdant Harvest Bowls', 'verdant-harvest-bowls', 5, 'Salads, Grain Bowls, Smoothies', '55 Sadashivanagar', '+1 555-2015', '1512621776951-a57141f2eefd', '1498837167922-ddd27525d352', 22, '1.99', '4.70', 144, 'Chef-crafted superfood bowls with roasted seasonal produce and house dressings.'],
  ['Brioche & Velvet Bakery', 'brioche-velvet-bakery', 6, 'Desserts, Pastries, Coffee', '31 Jayanagar 3rd Block', '+1 555-2016', '1551024601-bec78aea704b', '1509440159596-0249088772ff', 16, '1.49', '4.92', 510, 'Laminated butter croissants, Belgian chocolate tarts, and tiramisu.'],
];

export const DEMO_RESTAURANTS = restaurantRows.map(
  ([name, slug, category, cuisine_tags, address, phone, image, banner, delivery_time_mins, delivery_fee, rating, total_reviews, description], index) => {
    const categoryInfo = DEMO_RESTAURANT_CATEGORIES.find((item) => item.id === category);
    return {
      id: index + 1,
      owner: null,
      owner_username: 'demo-kitchen',
      category,
      category_name: categoryInfo.name,
      name,
      slug,
      description,
      cuisine_tags,
      address,
      city: 'Bengaluru',
      state: 'KA',
      phone,
      email: `${slug}@zestcraft.demo`,
      image_url: `https://images.unsplash.com/photo-${image}?w=800&q=80`,
      banner_url: `https://images.unsplash.com/photo-${banner}?w=1200&q=80`,
      opening_hours: { 'mon-fri': '10:00 - 23:00', 'sat-sun': '09:00 - 23:30' },
      is_open: true,
      is_approved: true,
      delivery_time_mins,
      delivery_fee,
      min_order_amount: '8.00',
      rating,
      total_reviews,
      latitude: (12.93 + index * 0.009).toFixed(6),
      longitude: (77.58 + index * 0.006).toFixed(6),
    };
  },
);

const foodRows = [
  [1, 3, 'Royal Hyderabadi Dum Biryani', '15.99', '13.49', false, true, '1563379091339-03b21ab4a4f8', 'Aged basmati rice slow-cooked with saffron, caramelized onions, and tender spiced chicken.', 35, 680],
  [1, 1, 'Smoked Butter Chicken', '14.50', null, false, true, '1603894584373-5ac82b2ae398', 'Charcoal-grilled tikka simmered in velvety tomato-fenugreek makhani gravy.', 28, 590],
  [1, 1, 'Paneer Tikka Masala', '12.99', '11.49', true, false, '1567188040759-fb8a883dc6d8', 'Tandoor-charred cottage cheese cubes in spiced onion-tomato masala.', 24, 470],
  [2, 2, 'Truffle Burrata Margherita', '16.99', '14.99', true, true, '1574071318508-1cdbab80d002', 'San Marzano tomatoes, creamy burrata, fresh basil, and black truffle oil.', 22, 710],
  [2, 2, 'Diavola Pepperoni Pie', '17.50', null, false, true, '1628840042765-356cda07504e', 'Crispy cupped pepperoni, fior di latte, and a chili honey drizzle.', 20, 760],
  [2, 2, 'Wild Mushroom Bianca', '15.50', null, true, false, '1513104890138-7c749659a591', 'Roasted mushrooms, garlic cream, thyme, and parmesan on sourdough crust.', 21, 620],
  [3, 4, 'Double Ember Smash Burger', '13.99', '11.99', false, true, '1568901346375-23c9450c58cd', 'Two crispy-edged beef patties, melted cheddar, house pickles, and smoky sauce.', 18, 840],
  [3, 4, 'Crispy Truffle Chicken Brioche', '12.49', null, false, false, '1626082927389-6cd097cdc6ec', 'Buttermilk fried chicken thigh, slaw, and garlic aioli on toasted brioche.', 19, 760],
  [3, 4, 'Plant-Based Avocado Melt', '12.99', null, true, false, '1550547660-d9450f859349', 'Grilled plant patty, smashed avocado, pickled red onion, and vegan cheddar.', 17, 590],
  [4, 5, 'Dragon Salmon Roll (8 pcs)', '16.00', '13.99', false, true, '1579871494447-9811cf80d66c', 'Torched salmon, avocado, cucumber, and yuzu-miso glaze.', 20, 510],
  [4, 5, 'Spicy Miso Tonkotsu Ramen', '15.49', null, false, true, '1569718212165-3a8278d5f624', 'Rich pork bone broth, soft egg, charred chashu, and bamboo shoots.', 25, 730],
  [4, 5, 'Crispy Tofu Teriyaki Bao', '10.99', null, true, false, '1563245372-f21724e3856d', 'Steamed buns stuffed with glazed crispy tofu and pickled daikon.', 16, 420],
  [5, 1, 'Mediterranean Falafel Quinoa Bowl', '12.50', '10.99', true, true, '1512621776951-a57141f2eefd', 'Herb falafel, tri-color quinoa, hummus, olives, and lemon tahini.', 18, 510],
  [5, 1, 'Chipotle Grilled Chicken Bowl', '13.99', null, false, false, '1546069901-ba9599a7e63c', 'Roasted sweet potato, black beans, avocado, and chipotle lime chicken.', 20, 590],
  [6, 6, 'Belgian Dark Chocolate Tart', '8.99', '7.49', true, true, '1578985545062-69928b1d9587', '70% dark chocolate ganache in a crisp cocoa sable shell.', 12, 410],
  [6, 6, 'Classic Espresso Tiramisu', '9.49', null, true, true, '1571877227200-a0d98ea607e9', 'Mascarpone zabaglione layered with espresso-soaked savoiardi.', 10, 390],
];

export const DEMO_FOOD_ITEMS = foodRows.map(
  ([restaurant, category, name, price, discount_price, is_veg, is_featured, image, description, prep_time_mins, calories], index) => {
    const restaurantInfo = DEMO_RESTAURANTS.find((item) => item.id === restaurant);
    const categoryInfo = DEMO_FOOD_CATEGORIES.find((item) => item.id === category);
    return {
      id: index + 1,
      restaurant,
      restaurant_name: restaurantInfo.name,
      restaurant_delivery_time: restaurantInfo.delivery_time_mins,
      category,
      category_name: categoryInfo.name,
      name,
      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      description,
      price,
      discount_price,
      effective_price: discount_price || price,
      image_url: `https://images.unsplash.com/photo-${image}?w=600&q=80`,
      is_veg,
      is_available: true,
      is_featured,
      stock_quantity: 40,
      prep_time_mins,
      calories,
      rating: '4.80',
      total_reviews: 38,
      images: [],
      created_at: '2026-12-01T10:00:00Z',
    };
  },
);

export const DEMO_COUPONS = [
  { id: 1, code: 'FIRST50', description: '50% off up to ₹12 on your first order', discount_type: 'percent', discount_value: '50.00', min_order_amount: '15.00', max_discount: '12.00', is_active: true },
  { id: 2, code: 'ZEST20', description: '20% off orders above ₹25', discount_type: 'percent', discount_value: '20.00', min_order_amount: '25.00', max_discount: '15.00', is_active: true },
  { id: 3, code: 'FLAT5', description: 'Flat ₹5 off any order above ₹20', discount_type: 'flat', discount_value: '5.00', min_order_amount: '20.00', max_discount: null, is_active: true },
];

const DEMO_REVIEWS = [
  { id: 1, restaurant: 1, username: 'FoodieAlex', rating: 5, comment: 'Rich flavors and generous portions. The biryani arrived hot.' },
  { id: 2, restaurant: 2, username: 'PriyaN', rating: 5, comment: 'Excellent sourdough crust and fresh ingredients.' },
  { id: 3, restaurant: 3, username: 'SamV', rating: 4, comment: 'A great burger with a perfectly crisp edge.' },
  { id: 4, restaurant: 4, username: 'MeeraK', rating: 5, comment: 'Fresh sushi and a deeply flavorful ramen broth.' },
  { id: 5, restaurant: 5, username: 'DanielB', rating: 5, comment: 'Bright, fresh ingredients and a filling bowl.' },
  { id: 6, restaurant: 6, username: 'RiyaS', rating: 5, comment: 'The chocolate tart was rich and beautifully made.' },
];

const readParams = (config) => {
  const url = new URL(config.url || '/', 'https://demo.local');
  const params = new URLSearchParams(url.search);
  Object.entries(config.params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null) params.set(key, String(value));
  });
  return params;
};

const list = (results) => ({ count: results.length, next: null, previous: null, results });

const filterFoods = (params) => {
  let results = DEMO_FOOD_ITEMS.slice();
  const search = (params.get('search') || '').trim().toLowerCase();
  const category = params.get('category');
  const restaurant = params.get('restaurant');
  const maxPrice = Number(params.get('max_price'));
  const minRating = Number(params.get('min_rating'));

  if (params.get('is_featured') === 'true') results = results.filter((item) => item.is_featured);
  if (category) results = results.filter((item) => item.category_name.toLowerCase() === category.toLowerCase()
    || DEMO_FOOD_CATEGORIES.find((entry) => entry.name === item.category_name)?.slug === category);
  if (restaurant) results = results.filter((item) => String(item.restaurant) === restaurant);
  if (params.get('is_veg') === 'true') results = results.filter((item) => item.is_veg);
  if (Number.isFinite(maxPrice) && maxPrice > 0) {
    results = results.filter((item) => Number(item.effective_price) <= maxPrice);
  }
  if (Number.isFinite(minRating) && minRating > 0) {
    results = results.filter((item) => Number(item.rating) >= minRating);
  }
  if (search) {
    results = results.filter((item) => [
      item.name,
      item.description,
      item.restaurant_name,
      item.category_name,
    ].some((value) => value.toLowerCase().includes(search)));
  }
  return results;
};

export const isLocalCatalogRequest = (config) => {
  if ((config.method || 'get').toLowerCase() !== 'get') return false;
  const path = (config.url || '').split('?')[0].replace(/\/+$/, '') || '/';
  return path === '/restaurants'
    || path === '/restaurants/categories'
    || /^\/restaurants\/\d+$/.test(path)
    || path === '/products/categories'
    || path === '/products/items'
    || /^\/products\/items\/\d+$/.test(path)
    || path === '/orders/coupons'
    || path === '/orders/reviews';
};

export const handleLocalCatalogRequest = (config) => {
  const path = (config.url || '').split('?')[0].replace(/\/+$/, '') || '/';
  const params = readParams(config);

  if (path === '/restaurants/categories') return list(DEMO_RESTAURANT_CATEGORIES);
  if (path === '/products/categories') return list(DEMO_FOOD_CATEGORIES);
  if (path === '/orders/coupons') return list(DEMO_COUPONS);
  if (path === '/orders/reviews') {
    const restaurant = params.get('restaurant');
    return list(DEMO_REVIEWS.filter((review) => String(review.restaurant) === restaurant));
  }

  if (path === '/restaurants') {
    let restaurants = DEMO_RESTAURANTS.slice();
    const search = (params.get('search') || '').trim().toLowerCase();
    const category = params.get('category');
    const minRating = Number(params.get('min_rating'));
    if (category) {
      restaurants = restaurants.filter((item) => item.category_name.toLowerCase() === category.toLowerCase()
        || DEMO_RESTAURANT_CATEGORIES.find((entry) => entry.name === item.category_name)?.slug === category);
    }
    if (params.get('is_open') === 'true') restaurants = restaurants.filter((item) => item.is_open);
    if (Number.isFinite(minRating) && minRating > 0) {
      restaurants = restaurants.filter((item) => Number(item.rating) >= minRating);
    }
    if (search) {
      restaurants = restaurants.filter((item) => [
        item.name,
        item.cuisine_tags,
        item.city,
        item.category_name,
      ].some((value) => value.toLowerCase().includes(search)));
    }
    return list(restaurants);
  }

  const restaurantDetail = path.match(/^\/restaurants\/(\d+)$/);
  if (restaurantDetail) {
    return DEMO_RESTAURANTS.find((item) => item.id === Number(restaurantDetail[1])) || null;
  }

  const foods = filterFoods(params);
  if (path === '/products/items') return list(foods);

  const foodDetail = path.match(/^\/products\/items\/(\d+)$/);
  if (foodDetail) {
    return DEMO_FOOD_ITEMS.find((item) => item.id === Number(foodDetail[1])) || null;
  }
  return null;
};
