export function filterProducts(products, { query = "", category = "all", sort = "featured" } = {}) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const result = products.filter((product) => {
    const matchesCategory = category === "all" || product.category === category;
    const searchableText = `${product.name} ${product.category} ${product.description || ""}`.toLocaleLowerCase();
    return matchesCategory && (!normalizedQuery || searchableText.includes(normalizedQuery));
  });

  if (sort === "price-asc") result.sort((a, b) => a.price_uzs - b.price_uzs);
  if (sort === "price-desc") result.sort((a, b) => b.price_uzs - a.price_uzs);
  if (sort === "name") result.sort((a, b) => a.name.localeCompare(b.name, "uz"));
  return result;
}

export function formatPrice(value) {
  return `${new Intl.NumberFormat("uz-UZ").format(Number(value))} so‘m`;
}

export function availabilityLabel(value) {
  if (value === "in_stock") return "Mavjud";
  if (value === "out_of_stock") return "Tugagan";
  return "Aniqlanmagan";
}

export function isServiceRoleKey(value) {
  if (typeof value !== "string") return false;
  if (value.startsWith("sb_secret_")) return true;
  const parts = value.split(".");
  if (parts.length !== 3) return false;
  try {
    const payloadSegment = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(payloadSegment.padEnd(Math.ceil(payloadSegment.length / 4) * 4, "=")));
    return payload.role === "service_role";
  } catch {
    return false;
  }
}
