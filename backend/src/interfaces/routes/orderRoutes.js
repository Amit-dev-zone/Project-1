const express = require('express');
const { validate, checkoutSchema } = require('../middleware/validate');
const { orderController } = require('../../container');

const router = express.Router();

// Public / Customer checkout & order tracking endpoints
router.post('/checkout', validate(checkoutSchema), orderController.checkout);
router.get('/:orderNumber', orderController.getOrderByNumber);

module.exports = router;
