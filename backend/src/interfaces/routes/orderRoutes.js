const express = require('express');
const { auth } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { validate, checkoutSchema, updateFulfillmentSchema } = require('../middleware/validate');
const { ROLES } = require('../../domain/entities/User');
const { orderController } = require('../../container');

const router = express.Router();

// Vendor-scoped order management (RBAC protected, must be before /:orderNumber)
router.get('/vendor', auth, authorize(ROLES.VENDOR, ROLES.ADMIN), orderController.getVendorOrders);
router.patch(
  '/:id/vendor-status',
  auth,
  authorize(ROLES.VENDOR, ROLES.ADMIN),
  validate(updateFulfillmentSchema),
  orderController.updateVendorFulfillment
);

// Public / Customer checkout & order tracking endpoints
router.post('/checkout', validate(checkoutSchema), orderController.checkout);
router.get('/:orderNumber', orderController.getOrderByNumber);

module.exports = router;
