const assert = require('node:assert/strict');
const items = require('./demo.json').map(([id, category, subCategory, sale_price, totalSales]) =>
  ({ id, category, subCategory, sale_price, totalSales }));
async function request(history, status = 200) {
  const response = await fetch(process.argv[2] || 'http://localhost:8080/recommendation/api/rank', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items, history }),
  });
  assert.equal(response.status, status);
  return (await response.json()).ids;
}
(async () => {
  assert.equal((await request([]))[0], 'Cork Yoga Mat');
  const audio = await request([items[0]]);
  assert.equal(audio[0], 'Metro Buds');
  assert(!audio.includes(items[0].id));
  assert.equal((await request([items[6]]))[0], 'Yoga Blocks');
  assert.deepEqual(await request(items), []);
  await request([null], 400);
  await request(Array(51).fill(items[0]), 400);
  console.log('Ranking smoke checks passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
