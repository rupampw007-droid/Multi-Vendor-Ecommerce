// Run against the local demo stack after seeding. No writes or external services.
const assert = require('node:assert/strict');

async function get(path, expected = 200) {
  const response = await fetch('http://127.0.0.1:8080/product/api/' + path, {
    signal: AbortSignal.timeout(5000),
  });
  assert.equal(response.status, expected, path);
  return response.json();
}

async function run() {
  const { products, total } = await get('get-all-products?limit=100');
  assert.ok(total >= 18);
  const demo = products.filter(item => item.slug.startsWith('demo-rank-'));
  assert.equal(demo.length, 18);
  assert.equal(new Set(demo.map(item => item.id)).size, 18);
  const detail = await get('get-product/' + demo[0].slug);
  assert.equal(detail.product.id, demo[0].id);
  const events = await get('get-all-events');
  assert.ok(events.products.every(item => item.starting_date && item.ending_date));
  await get('get-all-products?limit=-1', 400);
  await get('get-all-events?page=0', 400);
  await get('get-shop-products', 401);
  console.log('Demo catalog checks passed');
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
