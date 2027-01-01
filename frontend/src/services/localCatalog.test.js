import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEMO_FOOD_ITEMS,
  handleLocalCatalogRequest,
  isLocalCatalogRequest,
} from './localCatalog.js';

test('serves the storefront categories and featured food from the local catalog', () => {
  const categories = handleLocalCatalogRequest({ method: 'get', url: '/products/categories/' });
  const featured = handleLocalCatalogRequest({ method: 'get', url: '/products/items/?is_featured=true' });

  assert.equal(categories.results.length, 6);
  assert.ok(featured.results.length > 0);
  assert.ok(featured.results.every((item) => item.is_featured));
});

test('filters product search and restaurant category requests locally', () => {
  const food = handleLocalCatalogRequest({ method: 'get', url: '/products/items/?search=truffle' });
  const restaurants = handleLocalCatalogRequest({ method: 'get', url: '/restaurants/?category=artisanal-pizza' });

  assert.ok(food.results.length > 0);
  assert.ok(food.results.every((item) => item.name.toLowerCase().includes('truffle')));
  assert.equal(restaurants.results.length, 1);
  assert.equal(restaurants.results[0].slug, 'forno-vivo-pizzeria');
});

test('serves restaurant and food detail records without backend requests', () => {
  const restaurant = handleLocalCatalogRequest({ method: 'get', url: '/restaurants/1/' });
  const food = handleLocalCatalogRequest({ method: 'get', url: `/products/items/${DEMO_FOOD_ITEMS[0].id}/` });

  assert.equal(restaurant.name, 'Saffron & Ember Kitchen');
  assert.equal(food.name, 'Royal Hyderabadi Dum Biryani');
  assert.equal(isLocalCatalogRequest({ method: 'post', url: '/orders/reviews/' }), false);
});
