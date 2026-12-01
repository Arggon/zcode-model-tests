export function subtotal(items) {
  var total = 0;
  for (var index = 0; index < items.length; index++) {
    total += items[index].price * items[index].quantity;
  }
  return total;
}
