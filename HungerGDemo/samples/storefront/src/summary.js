import { getSubtotal } from './cart.js';
import { applyDiscount } from './discounts.js';

export function summarize(cart, discountPercent = 0) {
  const subtotal = getSubtotal(cart);
  // TODO: añadir impuestos
  return {
    subtotal,
    discount: Number((subtotal - applyDiscount(cart.items, discountPercent)).toFixed(2)),
    total: applyDiscount(cart.items, discountPercent),
  };
}
