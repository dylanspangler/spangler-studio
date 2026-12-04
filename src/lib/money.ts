const PACKAGE_PRICES: { name: string; cents: number; words: string[] }[] = [
  { name: "Basic", cents: 265_000, words: ["basic"] },
  { name: "Classic", cents: 360_000, words: ["classic"] },
  { name: "Signature", cents: 435_000, words: ["signature"] },
  { name: "Legacy", cents: 515_000, words: ["legacy"] },
];

export function formatMoney(cents: number) {
  const fraction = cents % 100 === 0 ? 0 : 2;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: fraction,
    maximumFractionDigits: fraction,
  }).format(cents / 100);
}

export function parseBudget(text: string | null | undefined): {
  cents: number;
  packageName: string | null;
} {
  const raw = (text ?? "").trim();
  const lower = raw.toLowerCase();
  let packageName: string | null = null;
  let cents = 0;
  for (const pkg of PACKAGE_PRICES) {
    if (pkg.words.some((word) => lower.includes(word))) {
      packageName = pkg.name;
      cents = pkg.cents;
      break;
    }
  }
  const match = raw.replace(/,/g, "").match(/(\d{3,6})(?:\.\d{1,2})?/);
  if (match) {
    const amount = Number(match[1]);
    if (amount >= 200 && amount <= 100_000) {
      cents = Math.round(amount * 100);
    }
  }
  return { cents, packageName };
}

export function depositCents(totalCents: number) {
  return Math.round(totalCents / 2);
}
