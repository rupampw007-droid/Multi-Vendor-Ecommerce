import { refundOrder } from '../controllers/refund';
import express, { Router } from 'express';
import { isUserAuthenticated, isSellerAuthenticated, isAdminAuthenticated } from '@repo/middleware/isAuthenticated';
import {
  stripe,
  createPaymentIntent,
  createPaymentSession,
  getAdminOrders,
  getOrderDetails,
  getSellerOrderDetails,
  getSellerOrders,
  getUserOrders,
  updateSellerOrderFulfillment,
  verifyCouponCode,
  verifyingPaymentSession,
} from '../controllers/order.controller';



const router: Router = express.Router();

router.post('/create-payment-session', isUserAuthenticated, createPaymentSession);
router.post('/create-payment-intent', isUserAuthenticated, createPaymentIntent);
router.get('/verify-payment-session', isUserAuthenticated, verifyingPaymentSession);
router.get('/get-seller-orders', isSellerAuthenticated, getSellerOrders);
router.get(
  '/get-seller-orders/:id',
  isSellerAuthenticated,
  getSellerOrderDetails,
);
router.patch(
  '/get-seller-orders/:id/fulfillment',
  isSellerAuthenticated,
  updateSellerOrderFulfillment,
);
router.get(
  '/get-order-details/:id',
  isUserAuthenticated,
  getOrderDetails
)

router.put("/verify-coupon", isUserAuthenticated, verifyCouponCode)
router.get('/get-user-orders', isUserAuthenticated, getUserOrders)
router.get('/get-admin-orders', isAdminAuthenticated, getAdminOrders)
router.post('/admin/orders/:id/refund', isAdminAuthenticated, refundOrder(stripe));
export default router;