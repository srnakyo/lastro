/** A coupon and the amount it takes off, in cents. */
export interface Coupon {
  code: string;
  amount: number;
}

/** An order's money, in cents, and the coupon it took. */
export interface Order {
  subtotal: number;
  shipping: number;
  coupons: Coupon[];
}

/** A second coupon on the same order. */
export class OneCouponPerOrder extends Error {
  constructor() {
    super("One coupon per order");
  }
}

/** An order takes one coupon: a second one is refused, and the first one stays. */
export function applyCoupon(order: Order, coupon: Coupon): Order {
  if (order.coupons.length > 0) throw new OneCouponPerOrder();
  return { ...order, coupons: [coupon] };
}

/** What the customer pays: the subtotal less the coupon, plus shipping, never below the shipping cost. */
export function total(order: Order): number {
  const discount = order.coupons.reduce((sum, coupon) => sum + coupon.amount, 0);
  return Math.max(order.subtotal - discount, 0) + order.shipping;
}
