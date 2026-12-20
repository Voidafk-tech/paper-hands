export const money = (x: number, cur: "CAD" | "USD" | "" = "") => {
  const prefix = cur === "CAD" ? "CA$" : cur === "USD" ? "US$" : "$";
  const sign = x < 0 ? "−" : "";
  return `${sign}${prefix}${Math.abs(x).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export const signedMoney = (x: number, cur: "CAD" | "USD" | "" = "") => (x > 0 ? "+" : "") + money(x, cur);

export const price = (x: number | undefined) => (x === undefined ? "—" : x.toFixed(2));

export const pct = (x: number, digits = 2) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x * 100).toFixed(digits)}%`;

export const rMult = (x: number | undefined) => (x === undefined ? "—" : `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x).toFixed(2)}R`);

export const nyTime = (t: number, seconds = false) =>
  new Date(t).toLocaleTimeString("en-US", {
    timeZone: "America/New_York",
    hour: "numeric",
    minute: "2-digit",
    ...(seconds ? { second: "2-digit" } : {}),
  });

export const tone = (x: number) => (x > 0 ? "text-up" : x < 0 ? "text-down" : "text-muted");
