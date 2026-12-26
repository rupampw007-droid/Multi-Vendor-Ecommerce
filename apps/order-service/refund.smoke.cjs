// Run from the repository root with node --import tsx apps/order-service/refund.smoke.cjs
// This process replaces every database and Stripe method used by the handler.
const assert = require('node:assert/strict');
const { refundOrder } = require('./src/controllers/refund.ts');
const db = require('../../packages/lib/prisma/prisma.ts').default;
const id = '112233445566778899001120';
const order = {
  id, paymentIntentId: 'pi_demo', userId: 'buyer', status: 'paid',
  totalAmount: 100, currency: 'inr', shopIds: ['a', 'b'],
};
const transfers = [4000, 5000].map((amount, i) => ({
  id: 'tr_' + i, amount, amount_reversed: 0, transfer_group: 'demo', currency: 'inr',
}));
let issued = 0;
let fail = true;
const refund = { id: 're_demo', amount: 10000, payment_intent: 'pi_demo', status: 'succeeded' };
const stripe = {
  paymentIntents: { retrieve: async () => ({
    id: 'pi_demo', status: 'succeeded', transfer_group: 'demo', currency: 'inr',
    amount_received: 10000, metadata: { sessionId: 'demo', userId: 'buyer' },
  }) },
  transfers: {
    list: async () => ({ data: transfers, has_more: false }),
    createReversal: async (transferId, { amount }, options) => {
      assert.equal(options.idempotencyKey, 'full-reversal-' + transferId);
      if (transferId === 'tr_1' && fail) {
        fail = false;
        throw Error('temporary failure');
      }
      const transfer = transfers.find(t => t.id === transferId);
      assert.equal(transfer.amount_reversed, 0);
      transfer.amount_reversed += amount;
      return { amount };
    },
  },
  refunds: {
    create: async (params, options) => {
      assert.equal(options.idempotencyKey, 'full-refund-pi_demo');
      assert.equal(params.amount, refund.amount);
      issued++;
      return refund;
    },
    retrieve: async () => refund,
  },
};
db.orders.findUnique = async () => ({ ...order });
db.orders.updateMany = db.orders.update = async ({ data }) => Object.assign(order, data);
const run = (confirmOrderId = id) => refundOrder(stripe)(
  { params: { id }, body: { confirmOrderId }, user: { id: 'admin' } },
  { json: data => data, status() { return this; } },
  error => { throw error; },
);
(async () => {
  await assert.rejects(run('wrong'), /Confirm/);
  assert.equal(issued, 0);
  await assert.rejects(run(), /temporary failure/);
  assert.equal(order.status, 'Reversal pending');
  assert.equal((await run()).status, 'Refunded');
  assert.equal((await run()).status, 'Refunded');
  assert.equal(issued, 1);
  assert.deepEqual(transfers.map(t => t.amount_reversed), [4000, 5000]);
  console.log('Multi-seller reversal and retry checks passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
