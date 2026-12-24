export function searchText(value?: string | number | null) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("vi")
    .replaceAll("đ", "d")
    .trim();
}

export function matchesMaterial(term: string, name: string, code?: string | null) {
  // A single letter should find names, not every item with a shared code prefix.
  return searchText(name).includes(term) ||
    (term.length >= 2 && searchText(code).includes(term));
}

export function matchesDocumentNumber(term: string, id?: number, code?: string | null) {
  if (id != null && `#${id}`.includes(term)) return true;
  const number = searchText(code);
  return /^[a-f0-9]{32}$/.test(number) ? number === term : number.includes(term);
}
