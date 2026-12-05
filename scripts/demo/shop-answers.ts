import { SCOPE_QUESTIONS } from "@lastro/shared";

export type Answers = Record<(typeof SCOPE_QUESTIONS)[number], string>;

/** The scope answers given so far, as the delivery takes them. */
export const answered = (answers: Partial<Answers>) => SCOPE_QUESTIONS.filter((q) => answers[q]).map((question) => ({ question, answer: answers[question] as string }));

export const CHECKOUT: Answers = {
  problem: "Customers drop the checkout when the shipping or the coupon surprises them at the end.",
  scope: "Free shipping above R$ 300 in the South and Southeast, one coupon per order, PIX and card with the total first.",
  rules: "R$ 300 is the subtotal after the coupon; a coupon never brings the total below the shipping.",
  trust: "R$ 301 to Curitiba ships free, a second coupon is refused, and the phone shows the total before confirming.",
  size: "Three requirements in two waves: the prices first, then the payment step.",
};

export const CART: Answers = {
  problem: "Customers lose what they picked when they sign out.",
  scope: "The cart keeps its items for 7 days, signed in or not.",
  rules: "7 days from when the item was added.",
  trust: "An item added 6 days ago is still there; one added 8 days ago is gone.",
  size: "One requirement, one wave.",
};

export const DARK: Answers = {
  problem: "Customers who browse at night in the dark theme cannot read the prices on some screens.",
  scope: "Every screen of the store in the dark theme and at phone width; the e-mails are left out.",
  rules: "Text at 4.5:1 contrast or more; nothing scrolls sideways at 390 px.",
  trust: "The contrast test passes on every screen, in the dark theme, on the phone.",
  size: "One requirement, one wave.",
};

export const STOCK: Partial<Answers> = {
  problem: "Customers order a size that is out of stock.",
  scope: "The stock of each size and \"last units\" at 3 or fewer.",
};
