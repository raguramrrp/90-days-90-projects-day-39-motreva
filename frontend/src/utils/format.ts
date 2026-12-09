const RATES: Record<string, { symbol: string; rate: number; locale: string }> = {
  INR: { symbol: "₹", rate: 1, locale: "en-IN" },
  USD: { symbol: "$", rate: 0.0119, locale: "en-US" },
  EUR: { symbol: "€", rate: 0.011, locale: "de-DE" },
  GBP: { symbol: "£", rate: 0.0094, locale: "en-GB" },
};

export function formatMoney(amountInr: number, currency = "INR", showPlus = false): string {
  const cfg = RATES[currency.toUpperCase()] ?? RATES.INR;
  const converted = Math.round(amountInr * cfg.rate);
  const formatted = Math.abs(converted).toLocaleString(cfg.locale);
  const prefix = converted < 0 ? "-" : showPlus && converted > 0 ? "+ " : "";
  return `${prefix}${cfg.symbol}${formatted}`;
}

export function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}
