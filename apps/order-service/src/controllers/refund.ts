import type { NextFunction, Request, Response } from 'express';
import type Stripe from 'stripe';
import prisma from '@repo/lib/prisma/prisma';
import { NotFoundError, ValidationError } from '@repo/error-handler';

// Separate charges and transfers require a distinct reversal for each destination.
// Persist the customer refund before reversing payouts so retries can resume.
export const refundOrder = (stripe: Stripe) => async (
  req: Request & { user?: { id: string } }, res: Response, next: NextFunction,
) => {
  try {
    const id = req.params.id;
    if (!/^[a-f0-9]{24}$/i.test(id) || !req.user || req.body?.confirmOrderId !== id) {
      throw new ValidationError('Confirm the order ID before refunding');
    }
    const order = await prisma.orders.findUnique({ where: { id } });
    if (!order) throw new NotFoundError('Order not found');
    if (order.status === 'Refunded') return res.json({ status: order.status });
    if (order.payoutPending) throw new ValidationError('Resolve outstanding payouts first');
    const intent = await stripe.paymentIntents.retrieve(order.paymentIntentId);
    const group = intent.transfer_group;
    const amount = Math.round(order.totalAmount * 100);
    if (!group || group !== intent.metadata.sessionId || intent.metadata.userId !== order.userId ||
        intent.status !== 'succeeded' || intent.amount_received !== amount || intent.currency !== order.currency) {
      throw new ValidationError('Payment and order do not match');
    }
    const transfers = await stripe.transfers.list({ transfer_group: group, limit: 100 });
    if (transfers.has_more || transfers.data.length !== order.shopIds.length ||
        transfers.data.some(t => t.transfer_group !== group || t.currency !== intent.currency) ||
        transfers.data.reduce((sum, t) => sum + t.amount, 0) > amount) {
      throw new ValidationError('Reconcile seller transfers before refunding');
    }
    const refund = order.refundId
      ? await stripe.refunds.retrieve(order.refundId)
      : await stripe.refunds.create({
          payment_intent: intent.id, amount,
          metadata: { orderId: id, adminId: req.user.id },
        }, { idempotencyKey: 'full-refund-' + intent.id });
    if (refund.amount !== amount || refund.payment_intent !== intent.id) {
      throw new ValidationError('Refund verification failed');
    }
    const status = refund.status === 'succeeded' ? 'Reversal pending'
      : refund.status === 'failed' || refund.status === 'canceled' ? 'Refund failed' : 'Refund pending';
    // A late concurrent request must never undo another worker's success.
    await prisma.orders.updateMany({
      where: { id, status: { notIn: ['Refunded', 'Reversal pending'] } },
      data: { refundId: refund.id, status },
    });
    if (status !== 'Reversal pending') return res.status(202).json({ status });
    for (const transfer of transfers.data) {
      const remaining = transfer.amount - transfer.amount_reversed;
      if (remaining <= 0) continue;
      const reversal = await stripe.transfers.createReversal(
        transfer.id, { amount: remaining, metadata: { orderId: id } },
        { idempotencyKey: 'full-reversal-' + transfer.id },
      );
      if (reversal.amount !== remaining) throw new ValidationError('Incomplete seller reversal');
    }
    await prisma.orders.update({ where: { id }, data: { status: 'Refunded' } });
    return res.json({ status: 'Refunded' });
  } catch (error) {
    return next(error);
  }
};
