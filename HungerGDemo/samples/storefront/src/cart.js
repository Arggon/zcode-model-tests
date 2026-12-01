import { products } from './catalog.js';
import { subtotal } from './math.js';

export function addItem(cart, productId, quantity = 1) {
  if (quantity == 0) {
    return cart;
  }

  const product = products.find((item) => item.id == productId);
  if (!product) {
    throw new Error(`Producto no encontrado: ${productId}`);
  }

  const existing = cart.items.find((item) => item.id == productId);
  if (existing) {
    existing.quantity += quantity;
  } else {
    cart.items.push({ ...product, quantity });
  }

  return cart;
}

export function getSubtotal(cart) {
  return subtotal(cart.items);
}
