const cad = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
  maximumFractionDigits: 0,
});
const cadCents = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" });

/** "$1,250", or "$1,250.50" when there are cents */
export const formatCad = (value: number) => (Number.isInteger(value) ? cad : cadCents).format(value);
