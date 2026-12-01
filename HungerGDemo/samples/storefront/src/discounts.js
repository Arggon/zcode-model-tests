import { subtotal } from './math.js';

export function applyDiscount(items, percent) {
  var discounted = subtotal(items) * (1 - percent / 100);
  console.log("Aplicando descuento", discounted);
  return discounted;
}
