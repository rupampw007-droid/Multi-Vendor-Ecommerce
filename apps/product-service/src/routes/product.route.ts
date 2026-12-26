import express, {Router} from 'express'
import { getBranding, createDiscountCodes, createProduct, deleteDiscountCode, deleteProduct, deleteProductImage, getAllEvents, getAllProducts, getCategories, getDiscountCodes, getFilteredEvents, getFilteredProducts, getFilteredShops, getProductDetails, getShopDetails, getShopProducts, recoverDeletedProduct, topShops, uploadProductImage } from '../controllers/product.controller';
import { isSellerAuthenticated } from '@repo/middleware/isAuthenticated';

const router: Router = express.Router();

router.get('/branding', getBranding)
router.get('/get-categories', getCategories)
router.post('/create-discount-code', isSellerAuthenticated, createDiscountCodes)
router.get('/get-discount-codes', isSellerAuthenticated, getDiscountCodes)
router.delete('/delete-discount-code/:id', isSellerAuthenticated, deleteDiscountCode)
router.post('/upload-product-image', isSellerAuthenticated, uploadProductImage)
router.delete('/delete-product-image', isSellerAuthenticated, deleteProductImage)
router.post('/create-product', isSellerAuthenticated, createProduct)
router.get('/get-shop-products', isSellerAuthenticated, getShopProducts)
router.delete('/delete-product/:id', isSellerAuthenticated, deleteProduct)
router.put('/recover-deleted-product/:id', isSellerAuthenticated, recoverDeletedProduct)
router.get('/get-all-products', getAllProducts)
router.get('/get-all-events', getAllEvents)
router.get('/get-product/:slug', getProductDetails)
router.get('/get-filtered-products', getFilteredProducts)
router.get('/get-filtered-events', getFilteredEvents)
router.get('/get-filtered-shops', getFilteredShops)
router.get('/get-shop/:id', getShopDetails)
router.get('/get-top-shops', topShops)
export default router