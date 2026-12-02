# Commerce

This is a three-screen shopping flow with a product list, a checkout that holds the cart, and an order confirmation, where totals are computed with integer cents and the cart lives in memory only.

## Fixtures

There are six products, numbered 0 to 5:

| i   | Name           | Price  |
| --- | -------------- | ------ |
| 0   | Canvas tote    | $24.00 |
| 1   | Ceramic mug    | $18.00 |
| 2   | Linen notebook | $12.50 |
| 3   | Brass pen      | $32.00 |
| 4   | Wool beanie    | $28.00 |
| 5   | Desk plant     | $16.00 |

Totals use these rules, with money in integer cents:

- Subtotal: the sum of each line's price times its quantity.
- Tax: 8 percent of the subtotal, rounded half up, computed as `(subtotal * 8 + 50) / 100` with integer division.
- Shipping: $5.00 when the subtotal is under $50.00, otherwise $0.00.
- Total: subtotal plus tax plus shipping.

Order numbers start at SN-1001 after each reset and go up by one for each order.

## Identifiers

Products screen:

- `commerce.product.<i>.name`, `commerce.product.<i>.price`: the product's name and price text.
- `commerce.product.<i>.add`: adds one unit of product `i` to the cart.
- `commerce.cart.count`: "0 items", "1 item", or "<n> items", counting units.
- `commerce.cart.open`: opens Checkout.

Checkout screen:

- `commerce.empty`, which reads "Your cart is empty.", exists only when the cart has no lines.
- `commerce.line.<i>.name`, `commerce.line.<i>.quantity`: the name and quantity of product `i` in the cart.
- `commerce.line.<i>.increment`, `commerce.line.<i>.decrement`: change the quantity by one; decrementing to zero removes the line.
- `commerce.subtotal`, `commerce.tax`, `commerce.shipping`, `commerce.total`: the totals.
- `commerce.address`: the shipping address text field.
- `commerce.card`: the card number field, which starts as "4242 4242 4242 4242".
- `commerce.place`: places the order; it is enabled only when the cart has lines and the address isn't empty.
- `commerce.back`: returns to the Products screen.

Confirmation screen:

- `commerce.order`: the order number, either "Order SN-1001" or the next number in sequence.
- `commerce.confirm.total`: "Paid <total>".

## Acceptance tests

**COMMERCE-1: the product list.** On the product list, `commerce.product.0.name` reads "Canvas tote", `commerce.product.0.price` reads "$24.00", and `commerce.product.5.name` reads "Desk plant".

**COMMERCE-2: adding to the cart.** Once you tap `commerce.product.1.add` twice and `commerce.product.0.add` once, `commerce.cart.count` should read "3 items".

**COMMERCE-3: totals.** Add product 1 twice and product 0 once, tap `commerce.cart.open`, and check the totals: `commerce.subtotal` shows "$60.00", `commerce.tax` shows "$4.80", `commerce.shipping` shows "$0.00", and `commerce.total` shows "$64.80".

**COMMERCE-4: changing quantities.** From the state in COMMERCE-3, tap `commerce.line.1.decrement`, and check that `commerce.line.1.quantity` shows "1", `commerce.subtotal` shows "$42.00", `commerce.tax` shows "$3.36", `commerce.shipping` shows "$5.00", and `commerce.total` shows "$50.36". Then tap `commerce.line.0.decrement`, and check that `commerce.line.0.name` doesn't exist, `commerce.subtotal` shows "$18.00", `commerce.tax` shows "$1.44", and `commerce.total` shows "$24.44".

**COMMERCE-5: placing an order.** Add product 1 twice and product 0 once, open Checkout, and type "12 Harbor Road" into `commerce.address`. Tap `commerce.place`, then check that `commerce.order` reads "Order SN-1001" and `commerce.confirm.total` reads "Paid $64.80".

**COMMERCE-6: an empty cart.** With nothing added to the cart, open Checkout; `commerce.empty` should exist and `commerce.place` should be disabled.
