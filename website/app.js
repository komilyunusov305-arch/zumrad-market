import { availabilityLabel, filterProducts, formatPrice, isServiceRoleKey } from "./catalogue.mjs";
import { SupabaseCustomerAuth } from "./auth.mjs";
import { purchaseStatusLabel, rewardLabel, rewardStatusLabel, stampProgress } from "./loyalty.mjs";

const demoProducts = [
  { id: "demo-1", name: "Mavsumiy sabzavotlar", description: "Namuna katalogi uchun misol mahsulot.", category: "Sabzavot va meva", quantity: 1, unit: "kg", price_uzs: 12000, availability: "in_stock", image_url: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=720&q=82" },
  { id: "demo-2", name: "Yangi olma", description: "Namuna katalogi uchun misol mahsulot.", category: "Sabzavot va meva", quantity: 1, unit: "kg", price_uzs: 18000, availability: "unknown", image_url: "https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?auto=format&fit=crop&w=720&q=82" },
  { id: "demo-3", name: "Qishloq noni", description: "Namuna katalogi uchun misol mahsulot.", category: "Non va pishiriq", quantity: 1, unit: "dona", price_uzs: 7000, availability: "in_stock", image_url: "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=720&q=82" },
  { id: "demo-4", name: "Sut", description: "Namuna katalogi uchun misol mahsulot.", category: "Sut mahsulotlari", quantity: 1, unit: "L", price_uzs: 14000, availability: "out_of_stock", image_url: "https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=720&q=82" },
  { id: "demo-5", name: "Tabiiy asal", description: "Namuna katalogi uchun misol mahsulot.", category: "Oziq-ovqat", quantity: 500, unit: "g", price_uzs: 42000, availability: "unknown", image_url: "https://images.unsplash.com/photo-1587049352851-8d4e89133924?auto=format&fit=crop&w=720&q=82" },
  { id: "demo-6", name: "Sabzi", description: "Namuna katalogi uchun misol mahsulot.", category: "Sabzavot va meva", quantity: 1, unit: "kg", price_uzs: 9000, availability: "in_stock", image_url: "https://images.unsplash.com/photo-1445282768818-728615cc910a?auto=format&fit=crop&w=720&q=82" },
  { id: "demo-7", name: "Tuxum", description: "Namuna katalogi uchun misol mahsulot.", category: "Sut mahsulotlari", quantity: 10, unit: "dona", price_uzs: 22000, availability: "unknown", image_url: "https://images.unsplash.com/photo-1518569656558-1f25e69d93d7?auto=format&fit=crop&w=720&q=82" },
  { id: "demo-8", name: "Yangi ko‘katlar", description: "Namuna katalogi uchun misol mahsulot.", category: "Sabzavot va meva", quantity: 1, unit: "to‘plam", price_uzs: 5000, availability: "in_stock", image_url: "https://images.unsplash.com/photo-1466637574441-749b8f19452f?auto=format&fit=crop&w=720&q=82" },
].map((product) => ({ ...product, demo: true }));

const PAGE_SIZE = 12;
const THEME_STORAGE_KEY = "zumrad-market-theme";

const elements = {
  banner: document.querySelector("#demo-banner"),
  bannerText: document.querySelector("#demo-banner-text"),
  search: document.querySelector("#product-search"),
  sort: document.querySelector("#sort-products"),
  categoryList: document.querySelector("#category-list"),
  refreshCatalogue: document.querySelector("#refresh-catalogue"),
  count: document.querySelector("#product-count"),
  notice: document.querySelector("#catalogue-notice"),
  grid: document.querySelector("#product-grid"),
  loadMore: document.querySelector("#load-more"),
  empty: document.querySelector("#empty-state"),
  clearFilters: document.querySelector("#clear-filters"),
  storeName: document.querySelector("#store-name"),
  storeDescription: document.querySelector("#store-description"),
  storeAddress: document.querySelector("#store-address"),
  storePhone: document.querySelector("#store-phone"),
  headerStoreLabel: document.querySelector("#header-store-label"),
  themeToggle: document.querySelector("#theme-toggle"),
  dialog: document.querySelector("#product-dialog"),
  dialogContent: document.querySelector("#dialog-content"),
  dialogClose: document.querySelector(".dialog-close"),
  adminDialog: document.querySelector("#admin-dialog"),
  adminDialogClose: document.querySelector("#admin-dialog-close"),
  openAdmin: document.querySelector("#open-admin"),
  adminLoginForm: document.querySelector("#admin-login-form"),
  adminEmail: document.querySelector("#admin-email"),
  adminPassword: document.querySelector("#admin-password"),
  storeEditForm: document.querySelector("#store-edit-form"),
  editStoreDescription: document.querySelector("#edit-store-description"),
  editStoreAddress: document.querySelector("#edit-store-address"),
  editStorePhone: document.querySelector("#edit-store-phone"),
  adminSignout: document.querySelector("#admin-signout"),
  adminFeedback: document.querySelector("#admin-feedback"),
  customerDialog: document.querySelector("#customer-dialog"),
  customerDialogClose: document.querySelector("#customer-dialog-close"),
  openCustomerAccount: document.querySelector("#open-customer-account"),
  customerSignedOut: document.querySelector("#loyalty-signed-out"),
  customerDashboard: document.querySelector("#loyalty-dashboard"),
  customerAuthFeedback: document.querySelector("#customer-auth-feedback"),
  customerEmailLoginForm: document.querySelector("#customer-email-login-form"),
  customerEmailRegisterForm: document.querySelector("#customer-email-register-form"),
  customerPhoneForm: document.querySelector("#customer-phone-form"),
  phoneAuthIntent: document.querySelector("#phone-auth-intent"),
  phoneRegisterName: document.querySelector("#phone-register-name"),
  phoneAuthNumber: document.querySelector("#phone-auth-number"),
  phoneCodeFields: document.querySelector("#phone-code-fields"),
  phoneAuthCode: document.querySelector("#phone-auth-code"),
  phoneAuthSubmit: document.querySelector("#phone-auth-submit"),
  resendPhoneCode: document.querySelector("#resend-phone-code"),
  customerNameLabel: document.querySelector("#customer-name-label"),
  customerContactLabel: document.querySelector("#customer-contact-label"),
  customerNameInput: document.querySelector("#customer-name-input"),
  stampBalance: document.querySelector("#stamp-balance"),
  stampGrid: document.querySelector("#stamp-grid"),
  stampProgress: document.querySelector("#stamp-progress"),
  loyaltyPublicCode: document.querySelector("#loyalty-public-code"),
  loyaltyQr: document.querySelector("#loyalty-qr"),
  rewardRequestForm: document.querySelector("#reward-request-form"),
  rewardChoice: document.querySelector("#reward-choice"),
  requestReward: document.querySelector("#request-reward"),
  customerLoyaltyFeedback: document.querySelector("#customer-loyalty-feedback"),
  customerProfileForm: document.querySelector("#customer-profile-form"),
  customerSignout: document.querySelector("#customer-signout"),
  customerPurchaseHistory: document.querySelector("#customer-purchase-history"),
  customerStampHistory: document.querySelector("#customer-stamp-history"),
  customerRewardHistory: document.querySelector("#customer-reward-history"),
  loyaltyAdminPanel: document.querySelector("#loyalty-admin-panel"),
  loyaltyAdminRole: document.querySelector("#loyalty-admin-role"),
  refreshLoyaltyAdmin: document.querySelector("#refresh-loyalty-admin"),
  purchaseIntakeForm: document.querySelector("#purchase-intake-form"),
  purchaseCustomerIdentifier: document.querySelector("#purchase-customer-identifier"),
  purchaseAmount: document.querySelector("#purchase-amount"),
  purchaseReference: document.querySelector("#purchase-reference"),
  loyaltyAdminFeedback: document.querySelector("#loyalty-admin-feedback"),
  customerSearchForm: document.querySelector("#customer-search-form"),
  customerSearchQuery: document.querySelector("#customer-search-query"),
  customerSearchResults: document.querySelector("#customer-search-results"),
  adminCustomerHistory: document.querySelector("#admin-customer-history"),
  pendingPurchases: document.querySelector("#pending-purchases"),
  pendingRewards: document.querySelector("#pending-rewards"),
  loyaltyAuditLog: document.querySelector("#loyalty-audit-log"),
};

let products = [];
let categories = [];
let selectedCategory = "all";
let visibleProductLimit = PAGE_SIZE;
let demoMode = false;
let publicConfig = null;
let currentStore = null;
let adminAccessToken = "";
let customerAuth = null;
let customerCard = null;
let customerProfile = null;
let customerPurchases = [];
let customerTransactions = [];
let customerRewards = [];
let loyaltyAdminRole = null;
let storeAdminAuthorized = false;
let pendingPhoneAuth = null;

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function safeImageUrl(value) {
  try {
    const url = new URL(value, window.location.href);
    return ["https:", "http:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function getImageUrl(product) {
  if (product.image_url) return safeImageUrl(product.image_url);
  if (product.image_path && publicConfig?.supabaseUrl) {
    const path = product.image_path.split("/").map(encodeURIComponent).join("/");
    return `${publicConfig.supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/product-images/${path}`;
  }
  return "";
}

function updateBanner(message, error = false) {
  elements.banner.hidden = !message;
  elements.bannerText.textContent = message;
  elements.banner.classList.toggle("is-error", error);
}

function showNotice(message, error = false) {
  elements.notice.hidden = !message;
  elements.notice.textContent = message;
  elements.notice.classList.toggle("is-error", error);
}

function applyTheme(theme, persist = false) {
  const selectedTheme = theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = selectedTheme;
  elements.themeToggle.setAttribute(
    "aria-label",
    selectedTheme === "dark" ? "Switch to light theme" : "Switch to dark theme",
  );
  const themeColor = document.querySelector("#theme-color");
  if (themeColor) themeColor.content = selectedTheme === "dark" ? "#101510" : "#f5f4ed";

  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, selectedTheme);
    } catch (error) {
      showNotice(`Mavzu o‘zgartirildi, ammo saqlanmadi: ${error.message}`, true);
    }
  }
}

function configureTheme() {
  const currentTheme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  applyTheme(currentTheme);
  elements.themeToggle.addEventListener("click", () => {
    const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(nextTheme, true);
  });
}

function setStore(store) {
  const name = store?.name || "Zumrad Market";
  elements.storeName.textContent = name;
  elements.headerStoreLabel.textContent = name;
  elements.storeDescription.textContent = store?.description || "Do‘kon tavsifi kiritilmagan.";
  elements.storeAddress.textContent = store?.address || "Manzil kiritilmagan";
  elements.storePhone.textContent = store?.phone || "Telefon kiritilmagan";
}

function renderCategories() {
  const items = ["all", ...new Set(categories.filter(Boolean))];
  elements.categoryList.innerHTML = items.map((category) => {
    const label = category === "all" ? "Barchasi" : category;
    return `<button class="category-chip" type="button" data-category="${escapeHtml(category)}" aria-pressed="${selectedCategory === category}">${escapeHtml(label)}</button>`;
  }).join("");
}

function availabilityClass(value) {
  if (value === "out_of_stock") return "is-out";
  if (value !== "in_stock") return "is-unknown";
  return "";
}

function renderProducts() {
  const shownProducts = filterProducts(products, {
    query: elements.search.value,
    category: selectedCategory,
    sort: elements.sort.value,
  });
  elements.count.textContent = `${shownProducts.length} mahsulot`;
  const visibleProducts = shownProducts.slice(0, visibleProductLimit);
  elements.loadMore.hidden = shownProducts.length <= visibleProducts.length;
  elements.empty.hidden = shownProducts.length > 0;
  elements.grid.hidden = shownProducts.length === 0;
  elements.grid.innerHTML = visibleProducts.map((product, index) => {
    const imageUrl = getImageUrl(product);
    const image = imageUrl
      ? `<img class="product-image" src="${escapeHtml(imageUrl)}" alt="${escapeHtml(product.name)}" loading="lazy" data-fallback="true">`
      : `<div class="product-image product-image-placeholder" role="img" aria-label="${escapeHtml(product.name)}"></div>`;
    const demoTag = product.demo || demoMode ? '<span class="product-demo-tag">NAMUNA · DEMO</span>' : "";
    return `<article class="product-card" tabindex="0" role="button" data-product-id="${escapeHtml(product.id)}" aria-label="${escapeHtml(`${product.name}, ${formatPrice(product.price_uzs)}`)}" style="animation-delay:${Math.min(index * 35, 245)}ms">
      <div class="product-image-wrap">${image}${demoTag}<span class="availability-pill ${availabilityClass(product.availability)}">${availabilityLabel(product.availability)}</span></div>
      <div class="product-info">
        <p class="product-category">${escapeHtml(product.category || "Boshqa mahsulotlar")}</p>
        <h3 class="product-name">${escapeHtml(product.name)}</h3>
        <div class="product-bottom"><p class="product-price">${formatPrice(product.price_uzs)}</p><span class="product-unit">${escapeHtml(product.quantity)} ${escapeHtml(product.unit)}</span></div>
        <span class="product-open-hint">Batafsil ma’lumot <span aria-hidden="true">↗</span></span>
      </div>
    </article>`;
  }).join("");
}

function openProduct(product) {
  const imageUrl = getImageUrl(product);
  const image = imageUrl
    ? `<img class="dialog-image" src="${escapeHtml(imageUrl)}" alt="${escapeHtml(product.name)}">`
    : '<div class="dialog-image" role="img" aria-label="Rasm mavjud emas"></div>';
  const updated = product.updated_at
    ? new Intl.DateTimeFormat("uz-UZ", { dateStyle: "medium", timeStyle: "short" }).format(new Date(product.updated_at))
    : "Namuna ma’lumot";
  elements.dialogContent.innerHTML = `<div class="dialog-layout">
    ${image}
    <div class="dialog-info">
      <p class="product-category">${escapeHtml(product.category || "Boshqa mahsulotlar")}</p>
      <h2 id="dialog-title">${escapeHtml(product.name)}</h2>
      <p class="dialog-quantity">${escapeHtml(product.quantity)} ${escapeHtml(product.unit)}</p>
      <p class="dialog-price">${formatPrice(product.price_uzs)}</p>
      <span class="availability-pill ${availabilityClass(product.availability)}">${availabilityLabel(product.availability)}</span>
      <p class="dialog-description">${escapeHtml(product.description || (product.demo ? "Bu mahsulot va uning narxi faqat namuna uchun kiritilgan." : "Mahsulot haqida qo‘shimcha ma’lumot berilmagan."))}</p>
      <p class="dialog-updated">Ma’lumot yangilangan: ${escapeHtml(updated)}${product.demo ? " · Demo" : ""}</p>
    </div>
  </div>`;
  elements.dialog.showModal();
}

function configureSearchKeyboard() {
  document.addEventListener("keydown", (event) => {
    if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
      event.preventDefault();
      elements.search.focus();
    }
    if (event.key === "Escape" && elements.dialog.open) elements.dialog.close();
  });
}

async function supabaseRequest(url, config, accessToken = config.supabaseAnonKey, options = {}) {
  const headers = {
    apikey: config.supabaseAnonKey,
    Authorization: `Bearer ${accessToken}`,
  };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.prefer) headers.Prefer = options.prefer;
  const response = await fetch(url, {
    method: options.method || "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const responseText = await response.text();
  let data = null;
  if (responseText) {
    try {
      data = JSON.parse(responseText);
    } catch {
      data = responseText;
    }
  }
  if (!response.ok) {
    const error = new Error(data?.msg || data?.message || `Supabase so‘rovi xato qaytardi (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return data;
}

function supabaseRestUrl(config, resource, filters = {}) {
  const url = new URL(`${config.supabaseUrl.replace(/\/$/, "")}/rest/v1/${resource}`);
  for (const [key, value] of Object.entries(filters)) url.searchParams.set(key, value);
  return url;
}

async function supabaseRpc(config, functionName, body, accessToken) {
  const url = `${config.supabaseUrl.replace(/\/$/, "")}/rest/v1/rpc/${functionName}`;
  return supabaseRequest(url, config, accessToken, { method: "POST", body });
}

function customerToken() {
  return customerAuth?.getAccessToken();
}

function setCustomerAuthFeedback(message, error = false) {
  elements.customerAuthFeedback.textContent = message;
  elements.customerAuthFeedback.classList.toggle("is-error", error);
}

function setCustomerLoyaltyFeedback(message, error = false) {
  elements.customerLoyaltyFeedback.textContent = message;
  elements.customerLoyaltyFeedback.classList.toggle("is-error", error);
}

function requireCustomerAuthReady() {
  if (!customerAuth || !publicConfig) throw new Error("Supabase hisob tizimi sozlanmagan.");
  if (!currentStore) throw new Error("Sodiqlik kartasi uchun do‘kon katalogi ommaga ochiq bo‘lishi kerak.");
}

function formatLocalDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("uz-UZ", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function renderHistoryList(container, entries, renderEntry, emptyMessage) {
  container.innerHTML = entries.length
    ? entries.map(renderEntry).join("")
    : `<p class="history-empty">${escapeHtml(emptyMessage)}</p>`;
}

function renderCustomerDashboard() {
  if (!customerProfile || !customerCard) return;
  const progress = stampProgress(customerCard.stamps_balance);
  const fullName = customerProfile.full_name || "Mijoz";
  const contacts = [customerProfile.email, customerProfile.phone].filter(Boolean).join(" · ");

  elements.customerSignedOut.hidden = true;
  elements.customerDashboard.hidden = false;
  elements.customerNameLabel.textContent = fullName;
  elements.customerContactLabel.textContent = contacts || "Tasdiqlangan aloqa ma’lumoti ko‘rsatilmagan.";
  elements.customerNameInput.value = fullName === "Mijoz" ? "" : fullName;
  elements.stampBalance.textContent = String(customerCard.stamps_balance);
  elements.stampGrid.innerHTML = Array.from({ length: 10 }, (_, index) =>
    `<span class="stamp-slot${index < progress.filledStamps ? " is-filled" : ""}" aria-hidden="true">${index < progress.filledStamps ? "✓" : index + 1}</span>`,
  ).join("");
  elements.stampGrid.setAttribute("aria-label", `${progress.filledStamps} / 10 muhr`);
  elements.loyaltyPublicCode.textContent = customerCard.public_code;

  if (progress.rewardsAvailable > 0) {
    elements.stampProgress.textContent = `${progress.rewardsAvailable} ta mukofot uchun muhr yetarli. ${progress.stampsTowardNextReward} ta muhr keyingi mukofot sari.`;
  } else {
    elements.stampProgress.textContent = `Keyingi mukofotgacha yana ${10 - progress.stampsTowardNextReward} ta muhr kerak. Muhrlar muddatsiz.`;
  }

  const activeReward = customerRewards.some((reward) => ["pending", "approved"].includes(reward.status));
  elements.requestReward.disabled = progress.rewardsAvailable < 1 || activeReward;
  if (activeReward) {
    setCustomerLoyaltyFeedback("Oldingi mukofot so‘rovingiz yakunlanishini kuting.");
  } else {
    setCustomerLoyaltyFeedback("");
  }

  if (typeof window.qrcode === "function") {
    try {
      const qr = window.qrcode(0, "M");
      qr.addData(`ZUMRAD:${customerCard.public_code}`);
      qr.make();
      elements.loyaltyQr.innerHTML = qr.createSvgTag(3, 5);
      elements.loyaltyQr.classList.remove("is-fallback");
      elements.loyaltyQr.setAttribute("aria-label", "Sodiqlik kartangiz QR kodi");
    } catch (error) {
      elements.loyaltyQr.textContent = customerCard.public_code;
      elements.loyaltyQr.classList.add("is-fallback");
      setCustomerLoyaltyFeedback(`QR kod hosil bo‘lmadi (${error.message}). Kassirga mijoz kodingizni ayting.`, true);
    }
  } else {
    elements.loyaltyQr.textContent = customerCard.public_code;
    elements.loyaltyQr.classList.add("is-fallback");
    elements.loyaltyQr.setAttribute("aria-label", "Mijoz kodi; uni kassirga ko‘rsating.");
  }

  renderHistoryList(elements.customerPurchaseHistory, customerPurchases, (purchase) => {
    const awarded = purchase.status === "approved" && purchase.stamp_awarded
      ? " · +1 muhr"
      : purchase.status === "approved" ? " · muhr berilmadi" : "";
    return `<article class="history-item">
      <div><strong>${formatPrice(purchase.amount_uzs)}</strong><span>${escapeHtml(purchaseStatusLabel(purchase.status))}${awarded}</span></div>
      <small>Chek: ${escapeHtml(purchase.receipt_reference)} · ${escapeHtml(formatLocalDate(purchase.created_at))}</small>
    </article>`;
  }, "Hozircha xarid so‘rovi yo‘q.");

  renderHistoryList(elements.customerStampHistory, customerTransactions, (transaction) => {
    const description = transaction.transaction_type === "purchase" ? "Tasdiqlangan xarid" : "Mukofot topshirildi";
    return `<article class="history-item">
      <div><strong>${transaction.delta > 0 ? "+" : ""}${transaction.delta} muhr</strong><span>${description}</span></div>
      <small>${escapeHtml(formatLocalDate(transaction.created_at))}</small>
    </article>`;
  }, "Muhrlar tarixi hozircha bo‘sh.");

  renderHistoryList(elements.customerRewardHistory, customerRewards, (reward) =>
    `<article class="history-item">
      <div><strong>${escapeHtml(rewardLabel(reward.reward))}</strong><span>${escapeHtml(rewardStatusLabel(reward.status))}</span></div>
      <small>${escapeHtml(formatLocalDate(reward.requested_at))}${reward.delivered_at ? ` · Topshirildi: ${escapeHtml(formatLocalDate(reward.delivered_at))}` : ""}</small>
    </article>`,
  "Hozircha mukofot so‘rovi yo‘q.");
}

async function loadCustomerDashboard() {
  if (!customerAuth?.user || !publicConfig || !currentStore) {
    throw new Error("Tasdiqlangan mijoz hisobi va ochiq do‘kon katalogi kerak.");
  }
  const accessToken = await customerToken();
  const userId = customerAuth.user.id;
  const profileUrl = supabaseRestUrl(publicConfig, "profiles", {
    id: `eq.${userId}`,
    select: "id,full_name,email,phone",
    limit: "1",
  });
  const profiles = await supabaseRequest(profileUrl, publicConfig, accessToken);
  if (!profiles.length) {
    throw new Error("Mijoz profili topilmadi. Email yoki telefon raqamingiz tasdiqlanganini tekshiring.");
  }

  const ensuredCards = await supabaseRpc(publicConfig, "loyalty_ensure_card", {
    p_store_id: currentStore.id,
  }, accessToken);
  const ensuredCard = Array.isArray(ensuredCards) ? ensuredCards[0] : ensuredCards;
  if (!ensuredCard?.card_id) throw new Error("Sodiqlik kartasini ochib bo‘lmadi.");

  const cardUrl = supabaseRestUrl(publicConfig, "loyalty_cards", {
    id: `eq.${ensuredCard.card_id}`,
    select: "id,public_code,stamps_balance",
    limit: "1",
  });
  const purchasesUrl = supabaseRestUrl(publicConfig, "purchase_requests", {
    customer_id: `eq.${userId}`,
    store_id: `eq.${currentStore.id}`,
    select: "id,amount_uzs,receipt_reference,status,stamp_awarded,created_at,reviewed_at,review_note",
    order: "created_at.desc",
    limit: "100",
  });
  const transactionsUrl = supabaseRestUrl(publicConfig, "stamp_transactions", {
    customer_id: `eq.${userId}`,
    store_id: `eq.${currentStore.id}`,
    select: "id,delta,transaction_type,created_at",
    order: "created_at.desc",
    limit: "100",
  });
  const rewardsUrl = supabaseRestUrl(publicConfig, "reward_requests", {
    customer_id: `eq.${userId}`,
    store_id: `eq.${currentStore.id}`,
    select: "id,reward,status,requested_at,approved_at,delivered_at,rejected_at,review_note",
    order: "requested_at.desc",
    limit: "100",
  });
  const [cards, purchases, transactions, rewards] = await Promise.all([
    supabaseRequest(cardUrl, publicConfig, accessToken),
    supabaseRequest(purchasesUrl, publicConfig, accessToken),
    supabaseRequest(transactionsUrl, publicConfig, accessToken),
    supabaseRequest(rewardsUrl, publicConfig, accessToken),
  ]);
  if (!cards.length) throw new Error("Sodiqlik kartasini yuklab bo‘lmadi.");

  customerProfile = profiles[0];
  customerCard = cards[0];
  customerPurchases = purchases;
  customerTransactions = transactions;
  customerRewards = rewards;
  renderCustomerDashboard();
}

function showCustomerSignedOut(message = "") {
  elements.customerSignedOut.hidden = false;
  elements.customerDashboard.hidden = true;
  if (message) setCustomerAuthFeedback(message, true);
}

function showCustomerAuthMode(mode) {
  const views = {
    login: elements.customerEmailLoginForm,
    register: elements.customerEmailRegisterForm,
    phone: elements.customerPhoneForm,
  };
  for (const [name, form] of Object.entries(views)) {
    form.hidden = name !== mode;
  }
  document.querySelectorAll("[data-customer-auth-mode]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.customerAuthMode === mode));
  });
  setCustomerAuthFeedback("");
}

async function completeCustomerSignIn() {
  await loadCustomerDashboard();
  elements.customerDialog.close();
  if (customerAuth.storageWarning) setCustomerLoyaltyFeedback(customerAuth.storageWarning);
}

async function restoreCustomerSession() {
  if (!customerAuth || !customerAuth.user) return;
  try {
    await customerAuth.restore();
    await completeCustomerSignIn();
  } catch (error) {
    customerAuth.clearSession();
    showCustomerSignedOut(error.message);
  }
}

async function submitCustomerEmailLogin(event) {
  event.preventDefault();
  setCustomerAuthFeedback("Kirish tekshirilmoqda...");
  const submitButton = elements.customerEmailLoginForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  try {
    requireCustomerAuthReady();
    await customerAuth.signInEmail({
      email: document.querySelector("#customer-login-email").value.trim(),
      password: document.querySelector("#customer-login-password").value,
    });
    await completeCustomerSignIn();
  } catch (error) {
    setCustomerAuthFeedback(error.message, true);
  } finally {
    submitButton.disabled = false;
  }
}

async function submitCustomerEmailRegistration(event) {
  event.preventDefault();
  setCustomerAuthFeedback("Hisob yaratilmoqda...");
  const submitButton = elements.customerEmailRegisterForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  try {
    requireCustomerAuthReady();
    const result = await customerAuth.registerEmail({
      fullName: document.querySelector("#customer-register-name").value.trim(),
      email: document.querySelector("#customer-register-email").value.trim(),
      password: document.querySelector("#customer-register-password").value,
    });
    if (customerAuth.user) {
      await completeCustomerSignIn();
    } else {
      setCustomerAuthFeedback(result?.msg || "Email manzilingizga tasdiqlash havolasi yuborildi. Tasdiqlagach, shu email bilan kiring.");
    }
  } catch (error) {
    setCustomerAuthFeedback(error.message, true);
  } finally {
    submitButton.disabled = false;
  }
}

function updatePhoneAuthFields() {
  const isRegister = elements.phoneAuthIntent.value === "register";
  elements.phoneRegisterName.required = isRegister;
  elements.phoneRegisterName.disabled = !isRegister;
  if (!isRegister) elements.phoneRegisterName.value = "";
  if (!pendingPhoneAuth) {
    elements.phoneCodeFields.hidden = true;
    elements.phoneAuthSubmit.textContent = "SMS kod yuborish";
  }
}

async function sendCustomerPhoneCode() {
  requireCustomerAuthReady();
  const phone = elements.phoneAuthNumber.value.trim();
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
    throw new Error("Telefonni xalqaro formatda kiriting, masalan +998901234567.");
  }
  const createUser = elements.phoneAuthIntent.value === "register";
  const fullName = elements.phoneRegisterName.value.trim();
  if (createUser && !fullName) throw new Error("Ro‘yxatdan o‘tish uchun ismingizni kiriting.");
  await customerAuth.sendPhoneOtp({ phone, fullName, createUser });
  pendingPhoneAuth = { phone, fullName, createUser };
  elements.phoneCodeFields.hidden = false;
  elements.phoneAuthSubmit.textContent = "SMS kodni tasdiqlash";
  setCustomerAuthFeedback("SMS tasdiqlash kodi yuborildi. Kodni kiriting.");
}

async function submitCustomerPhoneAuth(event) {
  event.preventDefault();
  const submitButton = elements.phoneAuthSubmit;
  submitButton.disabled = true;
  try {
    if (!pendingPhoneAuth) {
      requireCustomerAuthReady();
      setCustomerAuthFeedback("SMS provayderi orqali kod yuborilmoqda...");
      await sendCustomerPhoneCode();
      return;
    }
    const code = elements.phoneAuthCode.value.trim();
    if (!code) throw new Error("SMS orqali kelgan tasdiqlash kodini kiriting.");
    setCustomerAuthFeedback("Telefon raqami tasdiqlanmoqda...");
    await customerAuth.verifyPhoneOtp({ phone: pendingPhoneAuth.phone, token: code });
    pendingPhoneAuth = null;
    await completeCustomerSignIn();
  } catch (error) {
    setCustomerAuthFeedback(error.message, true);
  } finally {
    submitButton.disabled = false;
  }
}

async function signOutCustomer() {
  try {
    await customerAuth?.signOut();
    customerProfile = null;
    customerCard = null;
    customerPurchases = [];
    customerTransactions = [];
    customerRewards = [];
    showCustomerSignedOut();
    setCustomerAuthFeedback("Hisobdan chiqdingiz.");
  } catch (error) {
    showCustomerSignedOut(`Brauzerdagi sessiya yopildi. Serverdan chiqishda xatolik: ${error.message}`);
  }
}

async function requestCustomerReward(event) {
  event.preventDefault();
  elements.requestReward.disabled = true;
  setCustomerLoyaltyFeedback("Mukofot so‘rovi yuborilmoqda...");
  try {
    await supabaseRpc(publicConfig, "loyalty_request_reward", {
      p_store_id: currentStore.id,
      p_reward: elements.rewardChoice.value,
    }, await customerToken());
    await loadCustomerDashboard();
    setCustomerLoyaltyFeedback("So‘rovingiz yuborildi. Muhrlar mukofot topshirilgandagina yechiladi.");
  } catch (error) {
    setCustomerLoyaltyFeedback(error.message, true);
    elements.requestReward.disabled = false;
  }
}

async function saveCustomerProfile(event) {
  event.preventDefault();
  const name = elements.customerNameInput.value.trim();
  const submitButton = elements.customerProfileForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  setCustomerLoyaltyFeedback("Ism saqlanmoqda...");
  try {
    await supabaseRpc(publicConfig, "loyalty_update_customer_name", {
      p_full_name: name,
    }, await customerToken());
    await loadCustomerDashboard();
    setCustomerLoyaltyFeedback("Ismingiz saqlandi.");
  } catch (error) {
    setCustomerLoyaltyFeedback(error.message, true);
  } finally {
    submitButton.disabled = false;
  }
}

function configureCustomerAccount() {
  elements.openCustomerAccount.addEventListener("click", () => {
    if (!customerAuth) {
      setCustomerAuthFeedback("Supabase sozlanmagan. Hisob yaratish hozircha ishlamaydi.", true);
    } else {
      showCustomerAuthMode("login");
    }
    elements.customerDialog.showModal();
  });
  elements.customerDialogClose.addEventListener("click", () => elements.customerDialog.close());
  elements.customerDialog.addEventListener("click", (event) => {
    if (event.target === elements.customerDialog) elements.customerDialog.close();
  });
  document.querySelectorAll("[data-customer-auth-mode]").forEach((button) => {
    button.addEventListener("click", () => showCustomerAuthMode(button.dataset.customerAuthMode));
  });
  elements.customerEmailLoginForm.addEventListener("submit", submitCustomerEmailLogin);
  elements.customerEmailRegisterForm.addEventListener("submit", submitCustomerEmailRegistration);
  elements.customerPhoneForm.addEventListener("submit", submitCustomerPhoneAuth);
  elements.phoneAuthIntent.addEventListener("change", () => {
    pendingPhoneAuth = null;
    elements.phoneAuthCode.value = "";
    updatePhoneAuthFields();
  });
  elements.phoneAuthNumber.addEventListener("input", () => {
    if (pendingPhoneAuth && pendingPhoneAuth.phone !== elements.phoneAuthNumber.value.trim()) {
      pendingPhoneAuth = null;
      elements.phoneAuthCode.value = "";
      updatePhoneAuthFields();
    }
  });
  elements.resendPhoneCode.addEventListener("click", async () => {
    try {
      setCustomerAuthFeedback("Yangi SMS kod yuborilmoqda...");
      pendingPhoneAuth = null;
      await sendCustomerPhoneCode();
    } catch (error) {
      setCustomerAuthFeedback(error.message, true);
    }
  });
  elements.customerSignout.addEventListener("click", signOutCustomer);
  elements.rewardRequestForm.addEventListener("submit", requestCustomerReward);
  elements.customerProfileForm.addEventListener("submit", saveCustomerProfile);
  updatePhoneAuthFields();
}

function validateConfig(config) {
  if (!config || !config.supabaseUrl || !config.supabaseAnonKey || !config.storeSlug) return false;
  if (isServiceRoleKey(config.supabaseAnonKey)) {
    throw new Error("Frontend konfiguratsiyasida service-role kalit aniqlangan. Faqat anon/publishable key ishlating.");
  }
  const url = new URL(config.supabaseUrl);
  if (url.protocol !== "https:" && url.hostname !== "localhost") {
    throw new Error("Supabase URL HTTPS bo‘lishi kerak.");
  }
  return true;
}

async function loadStoreBySlug(config, accessToken = config.supabaseAnonKey) {
  const baseUrl = config.supabaseUrl.replace(/\/$/, "");
  const storeUrl = new URL(`${baseUrl}/rest/v1/stores`);
  storeUrl.searchParams.set("slug", `eq.${config.storeSlug}`);
  storeUrl.searchParams.set("select", "id,name,description,address,phone");
  storeUrl.searchParams.set("limit", "1");
  const stores = await supabaseRequest(storeUrl, config, accessToken);
  return stores[0] || null;
}

async function loadFromSupabase(config, accessToken = config.supabaseAnonKey) {
  const baseUrl = config.supabaseUrl.replace(/\/$/, "");
  const store = await loadStoreBySlug(config, accessToken);
  if (!store) return { store: null, products: [], categories: [] };

  const categoriesUrl = new URL(`${baseUrl}/rest/v1/categories`);
  categoriesUrl.searchParams.set("store_id", `eq.${store.id}`);
  categoriesUrl.searchParams.set("select", "id,name,sort_order");
  categoriesUrl.searchParams.set("order", "sort_order.asc,name.asc");
  const productsUrl = new URL(`${baseUrl}/rest/v1/products`);
  productsUrl.searchParams.set("store_id", `eq.${store.id}`);
  productsUrl.searchParams.set("is_active", "eq.true");
  productsUrl.searchParams.set("select", "id,name,description,quantity,unit,price_uzs,availability,image_url,image_path,updated_at,category_id");
  productsUrl.searchParams.set("order", "name.asc");
  productsUrl.searchParams.set("limit", "1000");
  const [categoryRows, productRows] = await Promise.all([
    supabaseRequest(categoriesUrl, config, accessToken),
    supabaseRequest(productsUrl, config, accessToken),
  ]);
  const categoryNames = new Map(categoryRows.map((category) => [category.id, category.name]));
  return {
    store,
    categories: categoryRows.map((category) => category.name),
    products: productRows.map((row) => ({
      ...row,
      category: categoryNames.get(row.category_id) || "Boshqa mahsulotlar",
      demo: false,
    })),
  };
}

async function checkStoreAdmin(config, storeId, accessToken) {
  const url = `${config.supabaseUrl.replace(/\/$/, "")}/rest/v1/rpc/is_store_admin`;
  return supabaseRequest(url, config, accessToken, {
    method: "POST",
    body: { target_store_id: storeId },
  });
}

function setAdminFeedback(message, error = false) {
  elements.adminFeedback.textContent = message;
  elements.adminFeedback.classList.toggle("is-error", error);
}

function showStoreEditor(store) {
  elements.adminLoginForm.hidden = true;
  elements.storeEditForm.hidden = !storeAdminAuthorized;
  elements.loyaltyAdminPanel.hidden = !loyaltyAdminRole;
  elements.adminPassword.value = "";
  if (storeAdminAuthorized) {
    elements.editStoreDescription.value = store.description || "";
    elements.editStoreAddress.value = store.address || "";
    elements.editStorePhone.value = store.phone || "";
  }
  if (loyaltyAdminRole) {
    elements.loyaltyAdminRole.textContent = `Vakolat: ${loyaltyAdminRole}`;
    loadLoyaltyAdminData().catch((error) => setLoyaltyAdminFeedback(error.message, true));
  }
  if (storeAdminAuthorized && loyaltyAdminRole) {
    setAdminFeedback("Do‘kon va sodiqlik boshqaruvi uchun ruxsat tasdiqlandi.");
  } else if (storeAdminAuthorized) {
    setAdminFeedback("Do‘kon ma’lumotlarini boshqarish ruxsati tasdiqlandi.");
  } else {
    setAdminFeedback("Sodiqlik boshqaruvi uchun ruxsat tasdiqlandi.");
  }
}

function showAdminLogin() {
  elements.adminLoginForm.hidden = false;
  elements.storeEditForm.hidden = true;
  elements.loyaltyAdminPanel.hidden = true;
  elements.adminPassword.value = "";
}

function setLoyaltyAdminFeedback(message, error = false) {
  elements.loyaltyAdminFeedback.textContent = message;
  elements.loyaltyAdminFeedback.classList.toggle("is-error", error);
}

function canReviewLoyaltyRequests() {
  return ["admin", "owner"].includes(loyaltyAdminRole);
}

async function loadLoyaltyAdminData() {
  if (!publicConfig || !currentStore || !adminAccessToken || !loyaltyAdminRole) return;
  if (canReviewLoyaltyRequests()) {
    const [purchases, rewards, auditLogs] = await Promise.all([
      supabaseRpc(publicConfig, "loyalty_admin_pending_purchases", { p_store_id: currentStore.id }, adminAccessToken),
      supabaseRpc(publicConfig, "loyalty_admin_pending_rewards", { p_store_id: currentStore.id }, adminAccessToken),
      supabaseRequest(supabaseRestUrl(publicConfig, "loyalty_audit_logs", {
        store_id: `eq.${currentStore.id}`,
        select: "id,actor_user_id,action,entity_type,entity_id,details,created_at",
        order: "created_at.desc",
        limit: "50",
      }), publicConfig, adminAccessToken),
    ]);
    renderPendingPurchases(purchases);
    renderPendingRewards(rewards);
    renderLoyaltyAuditLogs(auditLogs);
  } else {
    elements.pendingPurchases.innerHTML = '<p class="history-empty">Xaridlarni tasdiqlash huquqi faqat administrator yoki egada mavjud.</p>';
    elements.pendingRewards.innerHTML = '<p class="history-empty">Mukofotlarni tasdiqlash huquqi faqat administrator yoki egada mavjud.</p>';
    elements.loyaltyAuditLog.innerHTML = '<p class="history-empty">Amallar jurnalini ko‘rish huquqi administrator yoki egada mavjud.</p>';
  }
  setLoyaltyAdminFeedback("Sodiqlik ma’lumotlari yangilandi.");
}

function renderPendingPurchases(purchases) {
  renderHistoryList(elements.pendingPurchases, purchases, (purchase) => `
    <article class="history-item admin-queue-item">
      <div>
        <strong>${escapeHtml(purchase.customer_name || "Mijoz")} · ${formatPrice(purchase.amount_uzs)}</strong>
        <span>${escapeHtml(purchase.customer_phone || purchase.customer_email || "Aloqa ma’lumoti yo‘q")}</span>
      </div>
      <small>Chek: ${escapeHtml(purchase.receipt_reference)} · ${escapeHtml(formatLocalDate(purchase.created_at))}</small>
      <div class="admin-queue-actions">
        <button type="button" class="button button-dark" data-purchase-review="approve" data-request-id="${escapeHtml(purchase.request_id)}">Tasdiqlash</button>
        <button type="button" class="admin-secondary-button" data-purchase-review="reject" data-request-id="${escapeHtml(purchase.request_id)}">Rad etish</button>
      </div>
    </article>`,
  "Kutilayotgan xarid so‘rovlari yo‘q.");
}

function renderPendingRewards(rewards) {
  renderHistoryList(elements.pendingRewards, rewards, (reward) => `
    <article class="history-item admin-queue-item">
      <div>
        <strong>${escapeHtml(rewardLabel(reward.reward))} · ${escapeHtml(reward.customer_name || "Mijoz")}</strong>
        <span>${escapeHtml(reward.customer_phone || reward.customer_email || "Aloqa ma’lumoti yo‘q")} · ${escapeHtml(rewardStatusLabel(reward.status))}</span>
      </div>
      <small>${escapeHtml(formatLocalDate(reward.requested_at))}</small>
      <div class="admin-queue-actions">
        ${reward.status === "pending"
          ? `<button type="button" class="button button-dark" data-reward-review="approve" data-request-id="${escapeHtml(reward.request_id)}">Tasdiqlash</button>
             <button type="button" class="admin-secondary-button" data-reward-review="reject" data-request-id="${escapeHtml(reward.request_id)}">Rad etish</button>`
          : `<button type="button" class="button button-dark" data-reward-deliver data-request-id="${escapeHtml(reward.request_id)}">Topshirildi</button>`}
      </div>
    </article>`,
  "Kutilayotgan mukofot so‘rovlari yo‘q.");
}

function renderLoyaltyAuditLogs(logs) {
  renderHistoryList(elements.loyaltyAuditLog, logs, (entry) => `
    <article class="history-item">
      <div><strong>${escapeHtml(entry.action)}</strong><span>${escapeHtml(entry.entity_type)}</span></div>
      <small>${escapeHtml(formatLocalDate(entry.created_at))} · ${escapeHtml(entry.actor_user_id)}</small>
    </article>`,
  "Amallar jurnali hozircha bo‘sh.");
}

async function submitPurchaseIntake(event) {
  event.preventDefault();
  const button = elements.purchaseIntakeForm.querySelector('button[type="submit"]');
  button.disabled = true;
  setLoyaltyAdminFeedback("Xarid so‘rovi yuborilmoqda...");
  try {
    const amount = Number(elements.purchaseAmount.value);
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      throw new Error("Xarid summasini musbat butun son sifatida kiriting.");
    }
    const result = await supabaseRpc(publicConfig, "loyalty_submit_purchase", {
      p_store_id: currentStore.id,
      p_customer_identifier: elements.purchaseCustomerIdentifier.value.trim(),
      p_amount_uzs: amount,
      p_receipt_reference: elements.purchaseReference.value.trim(),
    }, adminAccessToken);
    elements.purchaseIntakeForm.reset();
    setLoyaltyAdminFeedback(`${result.customer_name || "Mijoz"} uchun xarid kutilayotgan tasdiq sifatida qayd etildi. Muhr faqat tasdiqlangach beriladi.`);
    await loadLoyaltyAdminData();
  } catch (error) {
    setLoyaltyAdminFeedback(error.message, true);
  } finally {
    button.disabled = false;
  }
}

async function reviewPurchaseRequest(requestId, decision) {
  setLoyaltyAdminFeedback("Xarid so‘rovi ko‘rib chiqilmoqda...");
  try {
    const result = await supabaseRpc(publicConfig, "loyalty_review_purchase", {
      p_request_id: requestId,
      p_decision: decision,
      p_note: null,
    }, adminAccessToken);
    const amount = decision === "approve" && result.stamps_awarded === 1
      ? "Bitta muhr berildi."
      : decision === "approve" ? "Xarid tasdiqlandi; muhr berilmadi." : "Xarid so‘rovi rad etildi.";
    setLoyaltyAdminFeedback(amount);
    await loadLoyaltyAdminData();
  } catch (error) {
    setLoyaltyAdminFeedback(error.message, true);
  }
}

async function reviewRewardRequest(requestId, decision) {
  setLoyaltyAdminFeedback("Mukofot so‘rovi ko‘rib chiqilmoqda...");
  try {
    await supabaseRpc(publicConfig, "loyalty_review_reward", {
      p_request_id: requestId,
      p_decision: decision,
      p_note: null,
    }, adminAccessToken);
    setLoyaltyAdminFeedback(decision === "approve"
      ? "Mukofot so‘rovi tasdiqlandi. Muhrlar topshirilganda yechiladi."
      : "Mukofot so‘rovi rad etildi.");
    await loadLoyaltyAdminData();
  } catch (error) {
    setLoyaltyAdminFeedback(error.message, true);
  }
}

async function deliverRewardRequest(requestId) {
  if (!window.confirm("Mukofot mijozga amalda topshirildimi? Faqat tasdiqlasangiz 10 muhr yechiladi.")) return;
  setLoyaltyAdminFeedback("Topshirish qayd etilmoqda...");
  try {
    const result = await supabaseRpc(publicConfig, "loyalty_deliver_reward", {
      p_request_id: requestId,
    }, adminAccessToken);
    setLoyaltyAdminFeedback(`Mukofot topshirildi. 10 muhr yechildi; qoldiq ${result.balance} muhr.`);
    await loadLoyaltyAdminData();
  } catch (error) {
    setLoyaltyAdminFeedback(error.message, true);
  }
}

async function searchLoyaltyCustomers(event) {
  event.preventDefault();
  const query = elements.customerSearchQuery.value.trim();
  setLoyaltyAdminFeedback("Mijoz qidirilmoqda...");
  try {
    const customers = await supabaseRpc(publicConfig, "loyalty_admin_search_customers", {
      p_store_id: currentStore.id,
      p_query: query,
    }, adminAccessToken);
    renderHistoryList(elements.customerSearchResults, customers, (customer) => `
      <article class="history-item customer-result">
        <div>
          <strong>${escapeHtml(customer.customer_name || "Mijoz")} · ${customer.stamps_balance} muhr</strong>
          <span>${escapeHtml(customer.customer_phone || customer.customer_email || "Aloqa ma’lumoti yo‘q")}</span>
        </div>
        <button type="button" class="admin-secondary-button" data-customer-history="${escapeHtml(customer.customer_id)}">Tarixni ko‘rish</button>
      </article>`,
    "Mos mijoz topilmadi.");
    setLoyaltyAdminFeedback(`${customers.length} ta mos mijoz topildi.`);
  } catch (error) {
    setLoyaltyAdminFeedback(error.message, true);
  }
}

async function loadAdminCustomerHistory(customerId) {
  try {
    const history = await supabaseRpc(publicConfig, "loyalty_admin_customer_history", {
      p_store_id: currentStore.id,
      p_customer_id: customerId,
    }, adminAccessToken);
    const profile = history.profile || {};
    const card = history.card || {};
    elements.adminCustomerHistory.hidden = false;
    elements.adminCustomerHistory.innerHTML = `
      <h4>${escapeHtml(profile.full_name || "Mijoz")} · ${card.stamps_balance} muhr</h4>
      <p>${escapeHtml(profile.email || "")} ${escapeHtml(profile.phone || "")}</p>
      <h5>Xaridlar</h5>
      <div class="loyalty-history-list">${(history.purchases || []).map((purchase) => `
        <article class="history-item"><div><strong>${formatPrice(purchase.amount_uzs)}</strong><span>${escapeHtml(purchaseStatusLabel(purchase.status))}${purchase.stamp_awarded ? " · +1 muhr" : ""}</span></div><small>${escapeHtml(purchase.receipt_reference)} · ${escapeHtml(formatLocalDate(purchase.created_at))}</small></article>`).join("") || '<p class="history-empty">Xaridlar yo‘q.</p>'}</div>
      <h5>Muhrlar va mukofotlar</h5>
      <div class="loyalty-history-list">${(history.transactions || []).map((transaction) => `
        <article class="history-item"><div><strong>${transaction.delta > 0 ? "+" : ""}${transaction.delta} muhr</strong><span>${escapeHtml(transaction.transaction_type)}</span></div><small>${escapeHtml(formatLocalDate(transaction.created_at))}</small></article>`).join("") || '<p class="history-empty">Muhr operatsiyalari yo‘q.</p>'}</div>
      <div class="loyalty-history-list">${(history.rewards || []).map((reward) => `
        <article class="history-item"><div><strong>${escapeHtml(rewardLabel(reward.reward))}</strong><span>${escapeHtml(rewardStatusLabel(reward.status))}</span></div><small>${escapeHtml(formatLocalDate(reward.requested_at))}</small></article>`).join("") || '<p class="history-empty">Mukofotlar yo‘q.</p>'}</div>`;
  } catch (error) {
    elements.adminCustomerHistory.hidden = false;
    elements.adminCustomerHistory.textContent = error.message;
  }
}

function configureLoyaltyAdmin() {
  elements.refreshLoyaltyAdmin.addEventListener("click", () => {
    loadLoyaltyAdminData().catch((error) => setLoyaltyAdminFeedback(error.message, true));
  });
  elements.purchaseIntakeForm.addEventListener("submit", submitPurchaseIntake);
  elements.customerSearchForm.addEventListener("submit", searchLoyaltyCustomers);
  elements.loyaltyAdminPanel.addEventListener("click", (event) => {
    const purchaseButton = event.target.closest("[data-purchase-review]");
    if (purchaseButton) {
      reviewPurchaseRequest(purchaseButton.dataset.requestId, purchaseButton.dataset.purchaseReview);
      return;
    }
    const rewardButton = event.target.closest("[data-reward-review]");
    if (rewardButton) {
      reviewRewardRequest(rewardButton.dataset.requestId, rewardButton.dataset.rewardReview);
      return;
    }
    const deliverButton = event.target.closest("[data-reward-deliver]");
    if (deliverButton) {
      deliverRewardRequest(deliverButton.dataset.requestId);
      return;
    }
    const customerButton = event.target.closest("[data-customer-history]");
    if (customerButton) loadAdminCustomerHistory(customerButton.dataset.customerHistory);
  });
}

async function reloadCatalogue() {
  elements.refreshCatalogue.disabled = true;
  try {
    if (demoMode) {
      products = demoProducts;
      categories = [...new Set(demoProducts.map((product) => product.category))];
      showNotice("Namuna katalogi yangilandi. Ma’lumotlar faqat demo uchun.");
    } else if (publicConfig) {
      const liveData = await loadFromSupabase(publicConfig);
      currentStore = liveData.store;
      products = liveData.products;
      categories = liveData.categories;
      setStore(currentStore);
      if (selectedCategory !== "all" && !categories.includes(selectedCategory)) selectedCategory = "all";
      showNotice(!currentStore
        ? "Do‘kon topilmadi yoki katalog hali ommaga ochilmagan."
        : products.length ? "" : "Bu do‘konda hozircha ommaga ko‘rinadigan faol mahsulot yo‘q.");
    } else {
      showNotice("Supabase sozlanmagan. Ommaviy katalogni yangilab bo‘lmadi.", true);
    }
    visibleProductLimit = PAGE_SIZE;
    renderCategories();
    renderProducts();
  } catch (error) {
    showNotice(`${error.message} Katalog ma’lumotlari yangilanmadi.`, true);
  } finally {
    elements.refreshCatalogue.disabled = false;
  }
}

async function signInAdmin(event) {
  event.preventDefault();
  setAdminFeedback("Kirish tekshirilmoqda...");
  const submitButton = elements.adminLoginForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  let candidateToken = "";
  try {
    if (!publicConfig || !validateConfig(publicConfig)) {
      throw new Error("Admin kirishi uchun avval Supabase public sozlamalarini kiriting.");
    }
    const authUrl = `${publicConfig.supabaseUrl.replace(/\/$/, "")}/auth/v1/token?grant_type=password`;
    const session = await supabaseRequest(authUrl, publicConfig, publicConfig.supabaseAnonKey, {
      method: "POST",
      body: {
        email: elements.adminEmail.value.trim(),
        password: elements.adminPassword.value,
      },
    });
    candidateToken = session?.access_token || "";
    if (!candidateToken) throw new Error("Kirish sessiyasi olinmadi. Hisob ma’lumotlarini tekshiring.");

    const store = await loadStoreBySlug(publicConfig, candidateToken);
    if (!store) {
      throw new Error("Bu hisob Zumrad Market ma’lumotlarini boshqarish uchun ruxsatga ega emas.");
    }

    storeAdminAuthorized = await checkStoreAdmin(publicConfig, store.id, candidateToken) === true;
    let roleLoadError = null;
    try {
      loyaltyAdminRole = await supabaseRpc(publicConfig, "loyalty_admin_role", {
        p_store_id: store.id,
      }, candidateToken);
      if (typeof loyaltyAdminRole !== "string") loyaltyAdminRole = null;
    } catch (error) {
      loyaltyAdminRole = null;
      roleLoadError = error;
    }
    if (!storeAdminAuthorized && !loyaltyAdminRole) {
      throw new Error("Bu hisobda Zumrad Market uchun vakolatli administrator yoki kassir roli yo‘q.");
    }

    adminAccessToken = candidateToken;
    currentStore = store;
    setStore(currentStore);
    showStoreEditor(currentStore);
    if (roleLoadError && storeAdminAuthorized) {
      setAdminFeedback(`Do‘kon boshqaruvi ishlaydi, ammo sodiqlik migratsiyasi yoki RPC mavjud emas: ${roleLoadError.message}`, true);
    }
  } catch (error) {
    adminAccessToken = "";
    storeAdminAuthorized = false;
    loyaltyAdminRole = null;
    showAdminLogin();
    let message = error.message;
    if (candidateToken && publicConfig) {
      try {
        const logoutUrl = `${publicConfig.supabaseUrl.replace(/\/$/, "")}/auth/v1/logout`;
        await supabaseRequest(logoutUrl, publicConfig, candidateToken, { method: "POST" });
      } catch (logoutError) {
        message += ` Vaqtinchalik sessiyani bekor qilishda xatolik: ${logoutError.message}`;
      }
    }
    setAdminFeedback(message, true);
  } finally {
    submitButton.disabled = false;
  }
}

async function saveStoreInfo(event) {
  event.preventDefault();
  if (!publicConfig || !adminAccessToken || !currentStore) {
    showAdminLogin();
    setAdminFeedback("Sessiya tugagan. Administrator sifatida qayta kiring.", true);
    return;
  }

  const submitButton = elements.storeEditForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  setAdminFeedback("Ma’lumotlar saqlanmoqda...");
  try {
    const storeUrl = new URL(`${publicConfig.supabaseUrl.replace(/\/$/, "")}/rest/v1/stores`);
    storeUrl.searchParams.set("id", `eq.${currentStore.id}`);
    storeUrl.searchParams.set("select", "id,name,description,address,phone");
    const updatedStores = await supabaseRequest(storeUrl, publicConfig, adminAccessToken, {
      method: "PATCH",
      prefer: "return=representation",
      body: {
        description: elements.editStoreDescription.value.trim() || null,
        address: elements.editStoreAddress.value.trim() || null,
        phone: elements.editStorePhone.value.trim() || null,
      },
    });
    if (!updatedStores?.length) throw new Error("O‘zgarishlar saqlanmadi. Admin huquqini va RLS sozlamalarini tekshiring.");
    currentStore = updatedStores[0];
    setStore(currentStore);
    setAdminFeedback("Do‘kon ma’lumotlari muvaffaqiyatli saqlandi.");
  } catch (error) {
    if (error.status === 401) {
      adminAccessToken = "";
      showAdminLogin();
      setAdminFeedback("Sessiya muddati tugadi. Administrator sifatida qayta kiring.", true);
    } else {
      setAdminFeedback(`${error.message} Ma’lumotlar saqlanmadi.`, true);
    }
  } finally {
    submitButton.disabled = false;
  }
}

async function signOutAdmin() {
  const accessToken = adminAccessToken;
  adminAccessToken = "";
  storeAdminAuthorized = false;
  loyaltyAdminRole = null;
  showAdminLogin();
  try {
    if (publicConfig && accessToken) {
      const logoutUrl = `${publicConfig.supabaseUrl.replace(/\/$/, "")}/auth/v1/logout`;
      await supabaseRequest(logoutUrl, publicConfig, accessToken, { method: "POST" });
    }
    setAdminFeedback("Administrator sessiyasi yopildi.");
  } catch (error) {
    setAdminFeedback(`Mahalliy sessiya yopildi; serverdan chiqishda xatolik: ${error.message}`, true);
  }
}

function configureAdminManagement() {
  elements.openAdmin.addEventListener("click", () => {
    if (adminAccessToken && currentStore) showStoreEditor(currentStore);
    else showAdminLogin();
    setAdminFeedback("");
    elements.adminDialog.showModal();
  });
  elements.adminDialogClose.addEventListener("click", () => elements.adminDialog.close());
  elements.adminDialog.addEventListener("click", (event) => {
    if (event.target === elements.adminDialog) elements.adminDialog.close();
  });
  elements.adminLoginForm.addEventListener("submit", signInAdmin);
  elements.storeEditForm.addEventListener("submit", saveStoreInfo);
  elements.adminSignout.addEventListener("click", signOutAdmin);
  configureLoyaltyAdmin();
}

async function loadConfig() {
  const configUrl = new URL("./config.json", import.meta.url);
  let response;
  try {
    response = await fetch(configUrl, { cache: "no-store" });
  } catch (error) {
    throw new Error(`Supabase config.json so‘rovi bajarilmadi: ${error.message}`);
  }
  if (!response.ok) {
    throw new Error(`Supabase config.json yuklanmadi (HTTP ${response.status}; ${configUrl.pathname}).`);
  }
  try {
    return await response.json();
  } catch (error) {
    throw new Error(`Supabase config.json JSON formati noto‘g‘ri: ${error.message}`);
  }
}

async function initialize() {
  configureTheme();
  configureAdminManagement();
  configureCustomerAccount();
  elements.dialogClose.addEventListener("click", () => elements.dialog.close());
  elements.dialog.addEventListener("click", (event) => {
    if (event.target === elements.dialog) elements.dialog.close();
  });
  elements.categoryList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    selectedCategory = button.dataset.category;
    visibleProductLimit = PAGE_SIZE;
    renderCategories();
    renderProducts();
  });
  elements.grid.addEventListener("click", (event) => {
    const card = event.target.closest("[data-product-id]");
    const product = products.find((item) => item.id === card?.dataset.productId);
    if (product) openProduct(product);
  });
  elements.grid.addEventListener("keydown", (event) => {
    if (!["Enter", " "].includes(event.key)) return;
    const card = event.target.closest("[data-product-id]");
    if (!card) return;
    event.preventDefault();
    const product = products.find((item) => item.id === card.dataset.productId);
    if (product) openProduct(product);
  });
  elements.grid.addEventListener("error", (event) => {
    if (event.target.matches("img[data-fallback]")) {
      event.target.removeAttribute("src");
      event.target.classList.add("image-unavailable");
      event.target.alt = "Mahsulot rasmi mavjud emas";
    }
  }, true);
  elements.search.addEventListener("input", () => {
    visibleProductLimit = PAGE_SIZE;
    renderProducts();
  });
  elements.sort.addEventListener("change", () => {
    visibleProductLimit = PAGE_SIZE;
    renderProducts();
  });
  elements.loadMore.addEventListener("click", () => {
    visibleProductLimit += PAGE_SIZE;
    renderProducts();
  });
  elements.refreshCatalogue.addEventListener("click", reloadCatalogue);
  elements.clearFilters.addEventListener("click", () => {
    selectedCategory = "all";
    visibleProductLimit = PAGE_SIZE;
    elements.search.value = "";
    elements.sort.value = "featured";
    renderCategories();
    renderProducts();
  });
  configureSearchKeyboard();

  let config = null;
  let configLoadError = null;
  try {
    config = await loadConfig();
  } catch (error) {
    configLoadError = error;
  }

  if (configLoadError) {
    demoMode = true;
    products = demoProducts;
    categories = [...new Set(demoProducts.map((product) => product.category))];
    setStore(null);
    updateBanner("Supabase sozlamalarini yuklab bo‘lmadi.", true);
    showNotice(`${configLoadError.message} Namuna ma’lumotlari ko‘rsatilmoqda; administrator kirishi sozlanmagan.`, true);
  } else if (config) {
    try {
      if (!validateConfig(config)) throw new Error("Supabase sozlamalari to‘liq emas. config.json faylini tekshiring.");
      publicConfig = config;
      customerAuth = new SupabaseCustomerAuth(config);
      updateBanner("");
    } catch (error) {
      publicConfig = null;
      customerAuth = null;
      products = [];
      categories = [];
      currentStore = null;
      setStore(null);
      updateBanner("Supabase sozlamalari yaroqsiz.", true);
      showNotice(`${error.message} Sayt namuna mahsulotlari ko‘rsatmaydi.`, true);
    }

    if (publicConfig) {
      try {
        const liveData = await loadFromSupabase(config);
        currentStore = liveData.store;
        products = liveData.products;
        categories = liveData.categories;
        setStore(currentStore);
        showNotice(!currentStore
          ? "Do‘kon topilmadi yoki katalog hali ommaga ochilmagan."
          : products.length ? "" : "Bu do‘konda hozircha ommaga ko‘rinadigan faol mahsulot yo‘q.");
        if (currentStore) await restoreCustomerSession();
      } catch (error) {
        products = [];
        categories = [];
        currentStore = null;
        setStore(null);
        updateBanner("Supabase katalogini yuklab bo‘lmadi.", true);
        showNotice(`${error.message} Katalog yuklanmadi; Supabase Auth sozlamalari saqlanib qoldi.`, true);
      }
    }
  } else {
    demoMode = true;
    products = demoProducts;
    categories = [...new Set(demoProducts.map((product) => product.category))];
    setStore(null);
    updateBanner("NAMUNA REJIMI · Bu haqiqiy do‘kon, mahsulot, narx yoki mavjudlik ma’lumoti emas.");
    showNotice("Ko‘rsatilgan mahsulotlar va narxlar faqat sayt ko‘rinishini namoyish etish uchun uydirma demo ma’lumotlardir.");
  }
  renderCategories();
  renderProducts();
}

initialize();
