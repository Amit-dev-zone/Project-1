const UserModel = require('./infrastructure/models/UserModel');
const ProductModel = require('./infrastructure/models/ProductModel');
const OrderModel = require('./infrastructure/models/OrderModel');

const UserRepository = require('./infrastructure/repositories/UserRepository');
const ProductRepository = require('./infrastructure/repositories/ProductRepository');
const OrderRepository = require('./infrastructure/repositories/OrderRepository');

const PasswordHasher = require('./infrastructure/security/PasswordHasher');
const TokenService = require('./infrastructure/security/TokenService');
const PaymentService = require('./infrastructure/services/PaymentService');
const CloudinaryService = require('./infrastructure/services/CloudinaryService');

const UserService = require('./application/services/UserService');
const ProductService = require('./application/services/ProductService');
const OrderService = require('./application/services/OrderService');

const AuthController = require('./interfaces/controllers/authController');
const ProductController = require('./interfaces/controllers/productController');
const OrderController = require('./interfaces/controllers/orderController');

// 1. Instantiate Infrastructure & Security
const passwordHasher = new PasswordHasher();
const tokenService = new TokenService();
const paymentService = new PaymentService();
const cloudinaryService = new CloudinaryService();

const userRepository = new UserRepository(UserModel);
const productRepository = new ProductRepository(ProductModel);
const orderRepository = new OrderRepository(OrderModel);

// 2. Instantiate Application Services
const userService = new UserService({
  userRepository,
  passwordHasher,
  tokenService,
});

const productService = new ProductService({
  productRepository,
});

const orderService = new OrderService({
  orderRepository,
  productRepository,
});

// 3. Instantiate Controllers
const authController = new AuthController({
  userService,
});

const productController = new ProductController({
  productService,
  cloudinaryService,
});

const orderController = new OrderController({
  orderService,
  paymentService,
});

module.exports = {
  userRepository,
  productRepository,
  orderRepository,
  passwordHasher,
  tokenService,
  paymentService,
  cloudinaryService,
  userService,
  productService,
  orderService,
  authController,
  productController,
  orderController,
};
