export function detailText(value: unknown) {
  const text = String(value ?? "").trim();
  return text && text !== "—" ? text : "";
}
