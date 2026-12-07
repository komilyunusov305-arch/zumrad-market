import test from "node:test";
import assert from "node:assert/strict";
import { availabilityLabel, filterProducts, formatPrice, isServiceRoleKey } from "../website/catalogue.mjs";

const products = [
  { name: "Olma", category: "Meva", description: "Qizil", price_uzs: 18000 },
  { name: "Non", category: "Non", description: "Yangi", price_uzs: 7000 },
  { name: "Nok", category: "Meva", description: "Shirin", price_uzs: 22000 },
];

test("search is case-insensitive across product name and description", () => {
  assert.deepEqual(filterProducts(products, { query: "QIZIL" }).map((item) => item.name), ["Olma"]);
});

test("category filter combines with search and excludes other categories", () => {
  assert.deepEqual(filterProducts(products, { category: "Meva", query: "shirin" }).map((item) => item.name), ["Nok"]);
});

test("price sorting returns a new sorted result without mutating source", () => {
  assert.deepEqual(filterProducts(products, { sort: "price-asc" }).map((item) => item.price_uzs), [7000, 18000, 22000]);
  assert.deepEqual(products.map((item) => item.price_uzs), [18000, 7000, 22000]);
});

test("formatters present UZS and all availability states in Uzbek", () => {
  assert.match(formatPrice(18000), /18[\s\u00a0]000.*so‘m/);
  assert.equal(availabilityLabel("in_stock"), "Mavjud");
  assert.equal(availabilityLabel("out_of_stock"), "Tugagan");
  assert.equal(availabilityLabel("unknown"), "Aniqlanmagan");
});

test("service-role keys are rejected while publishable keys remain accepted", () => {
  const payload = Buffer.from(JSON.stringify({ role: "service_role" })).toString("base64url");
  const fakeKey = (kind) => ["sb", kind, "test-placeholder"].join("_");
  assert.equal(isServiceRoleKey(`header.${payload}.signature`), true);
  assert.equal(isServiceRoleKey(fakeKey("secret")), true);
  assert.equal(isServiceRoleKey(fakeKey("publishable")), false);
});
