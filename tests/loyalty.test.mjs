import test from "node:test";
import assert from "node:assert/strict";
import { purchaseStatusLabel, rewardLabel, rewardStatusLabel, stampProgress } from "../website/loyalty.mjs";

test("stamp card displays exact reward progress for low and unlocked balances", () => {
  assert.deepEqual(stampProgress(0), {
    filledStamps: 0,
    rewardsAvailable: 0,
    stampsTowardNextReward: 0,
  });
  assert.deepEqual(stampProgress(9), {
    filledStamps: 9,
    rewardsAvailable: 0,
    stampsTowardNextReward: 9,
  });
  assert.deepEqual(stampProgress(10), {
    filledStamps: 10,
    rewardsAvailable: 1,
    stampsTowardNextReward: 0,
  });
  assert.deepEqual(stampProgress(12), {
    filledStamps: 10,
    rewardsAvailable: 1,
    stampsTowardNextReward: 2,
  });
});

test("stamp card rejects invalid balances rather than showing misleading progress", () => {
  assert.throws(() => stampProgress(-1), RangeError);
  assert.throws(() => stampProgress(1.5), RangeError);
});

test("reward names and request states have customer-readable labels", () => {
  assert.equal(rewardLabel("pepsi_1_5l"), "Pepsi 1.5L");
  assert.equal(rewardLabel("fanta_1_5l"), "Fanta 1.5L");
  assert.equal(purchaseStatusLabel("pending"), "Tekshirilmoqda");
  assert.equal(rewardStatusLabel("delivered"), "Topshirildi");
});

