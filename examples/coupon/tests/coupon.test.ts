import { expect, test } from "bun:test";
import { applyCoupon, OneCouponPerOrder, total, type Order } from "../src/coupon";

const order = (subtotal: number, shipping: number): Order => ({ subtotal, shipping, coupons: [] });

test("refuses a second coupon", () => {
  const first = applyCoupon(order(10_000, 2_000), { code: "WELCOME", amount: 1_000 });
  expect(() => applyCoupon(first, { code: "AGAIN", amount: 500 })).toThrow(OneCouponPerOrder);
  expect(first.coupons.map((c) => c.code)).toEqual(["WELCOME"]);
});

test("floors the total at shipping", () => {
  // The requester's example: a R$ 50 order, a R$ 60 coupon and R$ 20 shipping cost R$ 20.
  expect(total(applyCoupon(order(5_000, 2_000), { code: "BIG", amount: 6_000 }))).toBe(2_000);
});

test("takes the coupon off the subtotal", () => {
  // R$ 200 with a R$ 30 coupon and R$ 20 shipping: R$ 190.
  expect(total(applyCoupon(order(20_000, 2_000), { code: "THIRTY", amount: 3_000 }))).toBe(19_000);
});
