import { productPage } from "@extension/shops";
import { expect, test } from "@rstest/core";

test("keeps the product and drops how the shopper got there", () => {
  const zepto = "https://www.zepto.com/pn/oats/pvid/0b0d1f3a-6c1a-4b43-9f5e-2d3c8c1f0a11";
  for (const [address, page] of [
    [
      "https://www.amazon.in/Maggi-Noodles/dp/B00ABCD123/ref=sr_1_1?tag=x&qid=1#reviews",
      "https://www.amazon.in/Maggi-Noodles/dp/B00ABCD123",
    ],
    ["https://www.amazon.in/gp/product/B00ABCD123?psc=1", null],
    [
      "https://www.flipkart.com/oats/p/itm123?pid=CKBFFGHZ12345678&lid=LST",
      "https://www.flipkart.com/oats/p/itm123?pid=CKBFFGHZ12345678",
    ],
    ["https://blinkit.com/prn/maggi/prid/1234?utm_source=x", null],
    [
      "https://www.bigbasket.com/pd/266109/maggi-noodles/?nc=1",
      "https://www.bigbasket.com/pd/266109",
    ],
    [
      "https://www.jiomart.com/p/groceries/maggi/490001234/",
      "https://www.jiomart.com/p/groceries/maggi/490001234",
    ],
    [`${zepto}?x=1`, zepto],
  ] as const) {
    expect(productPage(address)).toBe(page ?? address.split("?")[0]);
  }
});

test("ignores every other page", () => {
  for (const address of [
    "https://www.amazon.in/gp/cart/view.html",
    "https://www.amazon.in/s?k=maggi",
    "https://www.amazon.com/dp/B00ABCD123",
    "https://amazon.in.example.com/dp/B00ABCD123",
    "https://www.flipkart.com/oats/p/itm123",
    "https://blinkit.com/prn/maggi/prid/abc",
    "https://blinkit.com/account/orders",
  ]) {
    expect(productPage(address)).toBeUndefined();
  }
});
