export const STAMP_PURCHASE_MINIMUM_UZS = 200_000;
export const STAMPS_PER_REWARD = 10;

export function stampProgress(stampsBalance) {
  const balance = Number(stampsBalance);
  if (!Number.isSafeInteger(balance) || balance < 0) {
    throw new RangeError("Stamp balance must be a non-negative integer.");
  }
  return {
    filledStamps: Math.min(balance, STAMPS_PER_REWARD),
    rewardsAvailable: Math.floor(balance / STAMPS_PER_REWARD),
    stampsTowardNextReward: balance % STAMPS_PER_REWARD,
  };
}

export function rewardLabel(reward) {
  if (reward === "pepsi_1_5l") return "Pepsi 1.5L";
  if (reward === "fanta_1_5l") return "Fanta 1.5L";
  return "Noma’lum mukofot";
}

export function purchaseStatusLabel(status) {
  return ({
    pending: "Tekshirilmoqda",
    approved: "Tasdiqlandi",
    rejected: "Rad etildi",
  })[status] || "Noma’lum holat";
}

export function rewardStatusLabel(status) {
  return ({
    pending: "Tasdiq kutilmoqda",
    approved: "Olib ketishga tayyor",
    delivered: "Topshirildi",
    rejected: "Rad etildi",
  })[status] || "Noma’lum holat";
}

