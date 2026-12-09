class OrderController {
  constructor({ orderService, paymentService }) {
    this.orderService = orderService;
    this.paymentService = paymentService;

    this.checkout = this.checkout.bind(this);
    this.getOrderByNumber = this.getOrderByNumber.bind(this);
    this.getVendorOrders = this.getVendorOrders.bind(this);
    this.updateVendorFulfillment = this.updateVendorFulfillment.bind(this);
  }

  async checkout(req, res, next) {
    try {
      const customerId = req.user?.id || null;
      const { customerInfo, items, paymentMethod = 'card', paymentDetails = {} } = req.body;

      // 1. Pre-validate inventory & compute server-side total before charging payment
      const { totalAmount } = await this.orderService.validateAndPriceItems(items);

      // 2. Process payment through gateway simulation
      const paymentInfo = await this.paymentService.processPayment({
        amount: totalAmount,
        method: paymentMethod,
        paymentDetails,
      });

      // 3. Atomically decrement stock & persist multi-vendor split order
      const order = await this.orderService.createOrder({
        customerId,
        customerInfo,
        items,
        paymentInfo,
      });

      res.status(201).json({
        success: true,
        message: 'Order placed and split across vendors successfully',
        data: order,
      });
    } catch (error) {
      next(error);
    }
  }

  async getOrderByNumber(req, res, next) {
    try {
      const { orderNumber } = req.params;
      const order = await this.orderService.getOrderByNumber(orderNumber);

      res.status(200).json({
        success: true,
        data: order,
      });
    } catch (error) {
      next(error);
    }
  }

  async getVendorOrders(req, res, next) {
    try {
      const vendorId = req.user.id;
      const orders = await this.orderService.getVendorOrders(vendorId);

      res.status(200).json({
        success: true,
        count: orders.length,
        data: orders,
      });
    } catch (error) {
      next(error);
    }
  }

  async updateVendorFulfillment(req, res, next) {
    try {
      const vendorId = req.user.id;
      const { id } = req.params;
      const { status, trackingNumber } = req.body;

      const updated = await this.orderService.updateVendorFulfillment(id, vendorId, {
        status,
        trackingNumber,
      });

      res.status(200).json({
        success: true,
        message: `Sub-order status updated to "${status}"`,
        data: updated,
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = OrderController;
