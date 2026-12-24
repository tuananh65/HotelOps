const prefix = "hotelops.compact.ordinary-request:";
const fields = [
  "categoryId",
  "requestRecipient",
  "title",
  "description",
  "roomId",
  "requesterDepartmentId",
  "checklistTemplateId",
  "dueAt",
] as const;

export type OrdinaryRequestDraft = Partial<
  Record<(typeof fields)[number], string>
>;

export function ordinaryRequestKey(userId: number, branch: number) {
  return `${prefix}${userId}:${branch}`;
}

export function readOrdinaryRequest(key: string): OrdinaryRequestDraft {
  const draft: OrdinaryRequestDraft = {};
  try {
    const stored = JSON.parse(sessionStorage.getItem(key) || "null");
    for (const field of fields) {
      if (typeof stored?.[field] === "string") draft[field] = stored[field];
    }
  } catch {
    // An unreadable draft must not block creation.
  }
  return draft;
}

export function saveOrdinaryRequest(
  key: string,
  form: HTMLFormElement,
  previous: OrdinaryRequestDraft,
): OrdinaryRequestDraft {
  const data = new FormData(form);
  const draft: OrdinaryRequestDraft = {};
  for (const field of fields) {
    const value = data.get(field);
    if (typeof value === "string") draft[field] = value;
  }
  if (!form.elements.namedItem("requestRecipient")) {
    // The catalog may still be loading while the user edits the title.
    draft.categoryId = previous.categoryId;
    draft.requestRecipient = previous.requestRecipient;
  } else if (draft.categoryId !== previous.categoryId) {
    // The recipient list still belongs to the old category in this event.
    delete draft.requestRecipient;
  }
  try {
    sessionStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // The live form remains usable when storage is full.
  }
  return draft;
}

export function clearOrdinaryRequests(key?: string) {
  try {
    if (key) sessionStorage.removeItem(key);
    else {
      for (const name of Object.keys(sessionStorage)) {
        if (name.startsWith(prefix)) sessionStorage.removeItem(name);
      }
    }
  } catch {
    // Storage restrictions must not block sign-out or closing the form.
  }
}
