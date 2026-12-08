const { Order, ORDER_STATUS, PAYMENT_STATUS } = require('../../domain/entities/Order');
const { PRODUCT_STATUS } = require('../../domain/entities/Product');

class OrderService {
  constructor({ orderRepository, productRepository }) {
    this.orderRepository = orderRepository;
    this.productRepository = productRepository;
  }

  async _resolveAndValidateItems(items = []) {
    if (!Array.isArray(items) || items.length === 0) {
      const error = new Error('Order must contain at least one item');
      error.statusCode = 400;
      throw error;
    }

    const resolvedItems = [];
    for (const reqItem of items) {
      const productId = reqItem.productId || reqItem.id;
      const quantity = Number(reqItem.quantity);

      if (!productId || !Number.isInteger(quantity) || quantity <= 0) {
        const error = new Error('Each order item requires a valid productId and positive integer quantity');
        error.statusCode = 400;
        throw error;
      }

      const product = await this.productRepository.findById(productId);
      if (!product) {
        const error = new Error(`Product not found: ${productId}`);
        error.statusCode = 404;
        throw error;
      }

      if (product.status !== PRODUCT_STATUS.ACTIVE) {
        const error = new Error(`Product "${product.title}" is not available for purchase`);
        error.statusCode = 400;
        throw error;
      }

      if (product.stock < quantity) {
        const error = new Error(
          `Insufficient stock for "${product.title}". Available: ${product.stock}, requested: ${quantity}`
        );
        error.statusCode = 400;
        throw error;
      }

      resolvedItems.push({ product, quantity });
    }

    return resolvedItems;
  }

  async validateAndPriceItems(items = []) {
    const resolvedItems = await this._resolveAndValidateItems(items);
    const totalAmount = Number(
      resolvedItems.reduce((sum, { product, quantity }) => sum + product.price * quantity, 0).toFixed(2)
    );
    return { resolvedItems, totalAmount };
  }

  /**
   * Creates a multi-vendor order:
   * 1. Validates every item against live inventory & active status
   * 2. Computes prices & subtotals strictly server-side
   * 3. Partitions items into isolated vendorSubOrders
   * 4. Decrements product stock & persists the Master Order
   */
  async createOrder({
    customerId = null,
    customerInfo,
    items = [],
    paymentInfo = { method: 'card', status: PAYMENT_STATUS.PENDING },
  }) {
    const resolvedItems = await this._resolveAndValidateItems(items);

    // Partition items by vendorId (Data Integrity & Zero Cross-Contamination Invariant)
    const vendorMap = new Map();
    for (const { product, quantity } of resolvedItems) {
      const vId = String(product.vendorId);
      if (!vendorMap.has(vId)) {
        vendorMap.set(vId, {
          vendorId: vId,
          vendorName: product.vendorName || 'Verified Merchant',
          items: [],
          subtotal: 0,
          status:
            paymentInfo.status === PAYMENT_STATUS.COMPLETED
              ? ORDER_STATUS.PROCESSING
              : ORDER_STATUS.PENDING,
        });
      }

      const bucket = vendorMap.get(vId);
      bucket.items.push({
        productId: product.id,
        title: product.title,
        price: product.price,
        quantity,
        imageUrl: product.imageUrl || '',
      });
      bucket.subtotal = Number((bucket.subtotal + product.price * quantity).toFixed(2));
    }

    const vendorSubOrders = Array.from(vendorMap.values());
    const masterStatus =
      paymentInfo.status === PAYMENT_STATUS.COMPLETED
        ? ORDER_STATUS.PROCESSING
        : ORDER_STATUS.PENDING;

    // Validate domain invariants via Order entity
    const orderEntity = new Order({
      customerId,
      customerInfo,
      vendorSubOrders,
      paymentInfo,
      status: masterStatus,
    });

    // Decrement stock for each purchased product
    for (const { product, quantity } of resolvedItems) {
      product.decreaseStock(quantity);
      await this.productRepository.update(product.id, product.vendorId, {
        stock: product.stock,
      });
    }

    const created = await this.orderRepository.create(orderEntity.toJSON());
    return created.toJSON();
  }

  async getOrderById(orderId) {
    const order = await this.orderRepository.findById(orderId);
    if (!order) {
      const error = new Error('Order not found');
      error.statusCode = 404;
      throw error;
    }
    return order.toJSON();
  }

  async getOrderByNumber(orderNumber) {
    const order = await this.orderRepository.findByOrderNumber(orderNumber);
    if (!order) {
      const error = new Error('Order not found');
      error.statusCode = 404;
      throw error;
    }
    return order.toJSON();
  }

  async getCustomerOrders({ customerId, email }) {
    const orders = await this.orderRepository.findByCustomer({ customerId, email });
    return orders.map((o) => o.toJSON());
  }

  /**
   * Returns only the calling vendor's isolated sub-order slice for each order
   */
  async getVendorOrders(vendorId) {
    if (!vendorId) {
      const error = new Error('Vendor ID is required');
      error.statusCode = 400;
      throw error;
    }

    const orders = await this.orderRepository.findByVendor(vendorId);
    return orders.map((order) => this._toVendorIsolatedView(order, vendorId));
  }

  async updateVendorFulfillment(orderId, vendorId, { status, trackingNumber = null }) {
    const order = await this.orderRepository.findById(orderId);
    if (!order) {
      const error = new Error('Order not found');
      error.statusCode = 404;
      throw error;
    }

    try {
      order.transitionSubOrderStatus(vendorId, status, trackingNumber);
    } catch (err) {
      const error = new Error(err.message);
      error.statusCode = err.message.includes('not found') ? 404 : 400;
      throw error;
    }

    const updated = await this.orderRepository.save(order);
    return this._toVendorIsolatedView(updated, vendorId);
  }

  _toVendorIsolatedView(order, vendorId) {
    const subOrder = order.vendorSubOrders.find(
      (s) => String(s.vendorId) === String(vendorId)
    );

    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerInfo: {
        fullName: order.customerInfo.fullName,
        city: order.customerInfo.city,
        state: order.customerInfo.state,
        postalCode: order.customerInfo.postalCode,
        address: order.customerInfo.address,
      },
      paymentStatus: order.paymentInfo.status,
      subOrder,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  }
}

module.exports = OrderService;
