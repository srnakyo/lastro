import { deliveriesService } from "@lastro/core";
import { SCOPE_QUESTIONS, type Actor } from "@lastro/shared";

type Answers = Record<(typeof SCOPE_QUESTIONS)[number], string>;

const answered = (answers: Partial<Answers>) => SCOPE_QUESTIONS.filter((q) => answers[q]).map((question) => ({ question, answer: answers[question] as string }));

const CHECKOUT: Answers = {
  problem: "Customers drop the checkout when the shipping or the coupon surprises them at the end.",
  scope: "Free shipping above R$ 300 in the South and Southeast, one coupon per order, PIX and card with the total first.",
  rules: "R$ 300 is the subtotal after the coupon; a coupon never brings the total below the shipping.",
  trust: "R$ 301 to Curitiba ships free, a second coupon is refused, and the phone shows the total before confirming.",
  size: "Three requirements in two waves: the prices first, then the payment step.",
};

const CART: Answers = {
  problem: "Customers lose what they picked when they sign out.",
  scope: "The cart keeps its items for 7 days, signed in or not.",
  rules: "7 days from when the item was added.",
  trust: "An item added 6 days ago is still there; one added 8 days ago is gone.",
  size: "One requirement, one wave.",
};

/**
 * The deliveries of shop-demo: the cart in its local test with one step checked, the checkout building its
 * first wave, and the product page still in its scope.
 */
export async function seedShopDeliveries(projectId: string, actor: Actor) {
  await deliveriesService.create(projectId, actor, { code: "DLV-CRT01", title: "Cart that keeps the items for 7 days", goal: "Customers find what they picked when they come back.", requirements: ["REQ-CRT01"], answers: answered(CART) });
  for (let i = 0; i < 2; i++) await deliveriesService.next(projectId, actor, "DLV-CRT01");
  await deliveriesService.plan(projectId, actor, "DLV-CRT01", { waves: [["REQ-CRT01"]] });
  for (let i = 0; i < 2; i++) await deliveriesService.next(projectId, actor, "DLV-CRT01");
  await deliveriesService.check(projectId, actor, "DLV-CRT01", { requirement: "REQ-CRT01", criterion: "AC-1", passed: true, via: "tests/cart.test.ts::keeps items for 7 days" });

  await deliveriesService.create(projectId, actor, { code: "DLV-CHK01", title: "Checkout: free shipping, coupon and payment", goal: "Fewer carts dropped at the checkout.", requirements: ["REQ-CPN01", "REQ-SHP01", "REQ-PAY01"], answers: answered(CHECKOUT) });
  for (let i = 0; i < 2; i++) await deliveriesService.next(projectId, actor, "DLV-CHK01");
  await deliveriesService.plan(projectId, actor, "DLV-CHK01", { waves: [["REQ-CPN01", "REQ-SHP01"], ["REQ-PAY01"]] });
  await deliveriesService.next(projectId, actor, "DLV-CHK01");

  await deliveriesService.create(projectId, actor, {
    code: "DLV-STK01", title: "Stock per size on the product page", requirements: ["REQ-STK01"],
    answers: answered({ problem: "Customers order a size that is out of stock.", scope: "The stock of each size and \"last units\" at 3 or fewer." }),
  });
}
