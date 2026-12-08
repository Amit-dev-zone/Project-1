const crypto = require('crypto');
const { PAYMENT_STATUS } = require('../../domain/entities/Order');

class PaymentService {
  /**
   * Simulates payment gateway authorization for Card, UPI, and COD.
   * Rejects cards ending in "0000" to allow deterministic decline testing.
   */
  async processPayment({ amount, method = 'card', paymentDetails = {} }) {
    const numericAmount = Number(amount);
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      const error = new Error('Payment amount must be greater than zero');
      error.statusCode = 400;
      throw error;
    }

    const supportedMethods = ['card', 'upi', 'cod'];
    if (!supportedMethods.includes(method)) {
      const error = new Error(`Unsupported payment method: ${method}`);
      error.statusCode = 400;
      throw error;
    }

    const randomSuffix = crypto.randomBytes(4).toString('hex').toUpperCase();

    if (method === 'card') {
      const rawCard = String(paymentDetails.cardNumber || '').replace(/[\s-]/g, '');
      if (rawCard.length < 15) {
        const error = new Error('Valid 15-16 digit card number is required');
        error.statusCode = 400;
        throw error;
      }

      if (rawCard.endsWith('0000')) {
        const error = new Error('Payment declined by issuing bank (test decline trigger)');
        error.statusCode = 402;
        throw error;
      }

      return {
        method: 'card',
        status: PAYMENT_STATUS.COMPLETED,
        transactionId: `TXN_CARD_${randomSuffix}`,
        paidAt: new Date(),
      };
    }

    if (method === 'upi') {
      return {
        method: 'upi',
        status: PAYMENT_STATUS.COMPLETED,
        transactionId: `TXN_UPI_${randomSuffix}`,
        paidAt: new Date(),
      };
    }

    // Cash on Delivery (COD)
    return {
      method: 'cod',
      status: PAYMENT_STATUS.PENDING,
      transactionId: `COD_${randomSuffix}`,
      paidAt: null,
    };
  }
}

module.exports = PaymentService;
