/** Top-level categories are sorted into income and expense columns by name, as in a chart of accounts. */
export function isIncomeCategory(name: string) {
  return /ingreso/i.test(name);
}

export function isCostCategory(name: string) {
  return /^costo/i.test(name);
}
