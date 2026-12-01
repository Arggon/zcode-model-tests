import test from 'node:test';
import assert from 'node:assert/strict';
import { subtotal } from '../src/math.js';
import { addItem, getSubtotal } from '../src/cart.js';
import { applyDiscount } from '../src/discounts.js';
import { summarize } from '../src/summary.js';

test('calcula el subtotal de varios productos', () => {
  const items = [
    { price: 89.9, quantity: 1 },
    { price: 49.9, quantity: 2 },
  ];
  assert.ok(Math.abs(subtotal(items) - 189.7) < 0.0001);
});

test('añade productos y acumula cantidades', () => {
  const cart = { items: [] };
  addItem(cart, 'keyboard', 1);
  addItem(cart, 'keyboard', 2);
  assert.equal(cart.items.length, 1);
  assert.equal(cart.items[0].quantity, 3);
  assert.ok(Math.abs(getSubtotal(cart) - 269.7) < 0.0001);
});

test('aplica un descuento válido con precisión monetaria', () => {
  const items = [{ price: 89.9, quantity: 1 }, { price: 49.9, quantity: 1 }];
  assert.equal(applyDiscount(items, 10), 125.82);
});

test('rechaza descuentos negativos', () => {
  assert.throws(() => applyDiscount([], -1), RangeError);
});

test('rechaza descuentos mayores que 100', () => {
  assert.throws(() => applyDiscount([], 101), RangeError);
});

test('genera un resumen consistente', () => {
  const cart = { items: [] };
  addItem(cart, 'keyboard', 1);
  const result = summarize(cart, 10);
  assert.equal(result.subtotal, 89.9);
  assert.equal(result.total, 80.91);
  assert.equal(result.discount, 8.99);
});
