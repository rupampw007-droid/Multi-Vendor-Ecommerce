import express, { Router } from 'express';
import {
  addUserAddress,
  deleteUserAddress,
  getUser,
  getUserAddresses,
  followShop,
  refreshToken,
  createShop,
  loginUser,
  loginAdmin,
  logoutUser,
  registerSeller,
  resetUserPassword,
  updateUserAddress,
  updateUserProfile,
  userForgotPassword,
  userRegestration,
  verifySeller,
  verifyUser,
  verifyUserForgotPassword,
  createStripeConnectLink,
  changeUserPassword,
  getStripeConnectStatus,
  loginSeller,
  getSeller,
  setDefaultUserAddress,
} from '../controllers/auth.controller';
import { isUserAuthenticated,
  isSellerAuthenticated,
} from '@repo/middleware/isAuthenticated';

export const router: Router = express.Router();

router.post('/user-registration', userRegestration);
router.post('/verify-user', verifyUser);
router.post('/login-user', loginUser);
router.post('/login-admin', loginAdmin);
router.post('/refresh-token', refreshToken);
router.get('/logged-in-user', isUserAuthenticated, getUser);
router.patch('/user-profile', isUserAuthenticated, updateUserProfile);
router.patch('/follow-shop/:shopId', isUserAuthenticated, followShop);
router.patch('/change-password-user', isUserAuthenticated, changeUserPassword);
router.post('/logout-user', logoutUser);
router
  .route('/user-addresses')
  .get(isUserAuthenticated, getUserAddresses)
  .post(isUserAuthenticated, addUserAddress);
router
  .route('/user-addresses/:id')
  .put(isUserAuthenticated, updateUserAddress)
  .delete(isUserAuthenticated, deleteUserAddress);
router.patch(
  '/user-addresses/:id/default',
  isUserAuthenticated,
  setDefaultUserAddress,
);
router.post('/forgot-password-user', userForgotPassword);
router.post('/reset-password-user', resetUserPassword);
router.post('/verify-forgot-password-user', verifyUserForgotPassword);
router.post('/seller-registration', registerSeller);
router.post('/verify-seller', verifySeller);
router.post('/create-shop', createShop);
router.get(
  '/stripe-connect-status',
  isSellerAuthenticated,
  getStripeConnectStatus,
);
router.post(
  '/create-stripe-link',
  isSellerAuthenticated,
  createStripeConnectLink,
);
router.post('/login-seller', loginSeller);
router.post('/logged-in-seller', isSellerAuthenticated, getSeller);
