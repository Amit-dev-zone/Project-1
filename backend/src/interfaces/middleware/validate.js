const { z } = require('zod');
const { ROLES } = require('../../domain/entities/User');
const { PRODUCT_STATUS } = require('../../domain/entities/Product');
const { ORDER_STATUS } = require('../../domain/entities/Order');

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters long').max(100),
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters long'),
  role: z.enum(Object.values(ROLES)).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const createProductSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters long').max(200),
  description: z.string().trim().max(5000).optional().default(''),
  price: z.coerce.number().min(0, 'Price must be a non-negative number'),
  stock: z.coerce.number().int().min(0, 'Stock must be a non-negative integer'),
  category: z.string().trim().min(1, 'Category is required'),
  status: z.enum(Object.values(PRODUCT_STATUS)).optional(),
  imageUrl: z.string().optional(),
});

const updateProductSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters long').max(200).optional(),
  description: z.string().trim().max(5000).optional(),
  price: z.coerce.number().min(0, 'Price must be a non-negative number').optional(),
  stock: z.coerce.number().int().min(0, 'Stock must be a non-negative integer').optional(),
  category: z.string().trim().min(1, 'Category is required').optional(),
  status: z.enum(Object.values(PRODUCT_STATUS)).optional(),
  imageUrl: z.string().optional(),
});

const checkoutSchema = z.object({
  customerInfo: z.object({
    fullName: z.string().trim().min(2, 'Full name is required'),
    email: z.string().trim().email('Valid email address is required'),
    phone: z.string().trim().min(5, 'Phone number is required'),
    address: z.string().trim().min(3, 'Delivery address is required'),
    city: z.string().trim().min(2, 'City is required'),
    state: z.string().trim().optional().default(''),
    postalCode: z.string().trim().min(3, 'Postal code is required'),
  }),
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1, 'Product ID is required'),
        quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1'),
      })
    )
    .min(1, 'Order must contain at least one item'),
  paymentMethod: z.enum(['card', 'upi', 'cod']).optional().default('card'),
  paymentDetails: z
    .object({
      cardNumber: z.string().optional(),
      cardExpiry: z.string().optional(),
      cardCvv: z.string().optional(),
    })
    .optional()
    .default({}),
});

const updateFulfillmentSchema = z.object({
  status: z.enum([
    ORDER_STATUS.PROCESSING,
    ORDER_STATUS.SHIPPED,
    ORDER_STATUS.DELIVERED,
    ORDER_STATUS.CANCELLED,
  ]),
  trackingNumber: z.string().trim().max(100).optional().nullable(),
});

const validate = (schema) => (req, res, next) => {
  try {
    const parsed = schema.parse(req.body);
    req.body = parsed;
    next();
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: error.flatten().fieldErrors,
      });
    }
    next(error);
  }
};

module.exports = {
  validate,
  registerSchema,
  loginSchema,
  createProductSchema,
  updateProductSchema,
  checkoutSchema,
  updateFulfillmentSchema,
};
