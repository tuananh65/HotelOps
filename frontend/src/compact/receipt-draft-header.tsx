import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useSyncExternalStore,
} from "react";
import { api, message, sessionToken, type Row } from "./api";

export type ReceiptDraftHandle = { flush: () => Promise<void> };
type DraftState = {
  supplierName: string;
  reason: string;
  saving: boolean;
  error: string;
  dirty: boolean;
};
const drafts = new Map<string, ReturnType<typeof createDraft>>();
function createDraft(doc: Row) {
  const ownerSession = sessionToken();
  let version = doc.rowVersion;
  let saved = JSON.stringify([doc.supplierName || "", doc.reason || ""]);
  let state: DraftState = {
    supplierName: doc.supplierName || "",
    reason: doc.reason || "",
    saving: false,
    error: "",
    dirty: false,
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  let flight: Promise<void> | undefined;
  const listeners = new Set<() => void>();
  const publish = (patch: Partial<DraftState>) => {
    state = { ...state, ...patch };
    listeners.forEach((fn) => fn());
  };
  const flush = (): Promise<void> => {
    clearTimeout(timer);
    if (flight) return flight;
    if (!state.dirty) return Promise.resolve();
    flight = (async () => {
      publish({ saving: true, error: "" });
      try {
        while (state.dirty) {
          if (sessionToken() !== ownerSession)
            throw new Error(
              "Phiên đăng nhập đã thay đổi. Nội dung chưa được lưu.",
            );
          const { supplierName, reason } = state;
          const sent = JSON.stringify([supplierName, reason]);
          const result = await api(
            `documents/${doc.documentId}/receipt-draft`,
            { rowVersion: version, supplierName, reason },
            "PUT",
          );
          version = result.fields.rowVersion;
          saved = sent;
          publish({
            dirty: JSON.stringify([state.supplierName, state.reason]) !== saved,
          });
        }
      } catch (e) {
        publish({ error: message(e) });
        throw e;
      } finally {
        publish({ saving: false });
        flight = undefined;
      }
    })();
    return flight;
  };
  return {
    snapshot: () => state,
    subscribe: (fn: () => void) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    sync: (next: Row) => {
      if (!state.dirty && !state.saving && version !== next.rowVersion) {
        version = next.rowVersion;
        saved = JSON.stringify([next.supplierName || "", next.reason || ""]);
        publish({
          supplierName: next.supplierName || "",
          reason: next.reason || "",
        });
      }
    },
    change: (patch: Partial<DraftState>) => {
      publish(patch);
      publish({
        dirty: JSON.stringify([state.supplierName, state.reason]) !== saved,
      });
      clearTimeout(timer);
      timer = setTimeout(() => {
        void flush().catch(() => {});
      }, 400);
    },
    flush,
  };
}

export default forwardRef<ReceiptDraftHandle, { doc: Row; pending: boolean }>(
  function ReceiptDraftHeader({ doc, pending }, ref) {
    const key = `${sessionToken()}:${doc.documentId}`;
    if (!drafts.has(key)) drafts.set(key, createDraft(doc));
    const draft = drafts.get(key)!;
    const state = useSyncExternalStore(draft.subscribe, draft.snapshot);
    useImperativeHandle(ref, () => ({ flush: draft.flush }), [draft]);
    useEffect(() => {
      draft.sync(doc);
    }, [draft, doc.rowVersion]);
    useEffect(() => {
      const leaving = (event: BeforeUnloadEvent) => {
        if (draft.snapshot().dirty) {
          void draft.flush().catch(() => {});
          event.preventDefault();
          event.returnValue = "";
        }
      };
      window.addEventListener("beforeunload", leaving);
      return () => {
        window.removeEventListener("beforeunload", leaving);
        void draft.flush().catch(() => {});
      };
    }, [draft]);
    return (
      <form
        onSubmit={(e) => e.preventDefault()}
        onBlur={() => {
          void draft.flush().catch(() => {});
        }}
      >
        <label>
          Nhà cung cấp
          <input
            disabled={pending}
            maxLength={200}
            value={state.supplierName}
            onChange={(e) => draft.change({ supplierName: e.target.value })}
          />
        </label>
        <label>
          Ghi chú nhập kho
          <textarea
            disabled={pending}
            maxLength={2000}
            value={state.reason}
            onChange={(e) => draft.change({ reason: e.target.value })}
          />
        </label>
        <p role="status">
          {state.error
            ? `Chưa lưu được: ${state.error}`
            : state.saving
              ? "Đang tự lưu…"
              : state.dirty
                ? "Chờ tự lưu…"
                : "Đã lưu"}
        </p>
        {state.error && (
          <button
            type="button"
            disabled={state.saving}
            onClick={() => {
              void draft.flush().catch(() => {});
            }}
          >
            Thử lưu lại
          </button>
        )}
      </form>
    );
  },
);
