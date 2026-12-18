import { useState } from "react";
import { api, ApiError, message, timestamp, type Row } from "./api";
import { useAuth } from "./auth";
import { State, useQuery } from "./ui";
import { AlertPopup } from "./alert-popup";

export default function AccountInvitations({
  user,
  changed,
}: {
  user: Row;
  changed: () => void;
}) {
  const { can } = useAuth();
  const [revision, setRevision] = useState(0),
    [pending, setPending] = useState(false),
    [error, setError] = useState<unknown>(null);
  const query = useQuery(`invitations/users/${user.userId}`, revision);
  const rows: Row[] = query.data?.items || [];
  if (query.data && !rows.length) return null;
  // Changing the temporary password activates the account without using the email link.
  const activationConflict =
    error instanceof ApiError && error.code === "ACCOUNT_ALREADY_ACTIVATED";
  const activated =
    user.temporaryPasswordExpiresAt === null ||
    !!rows[0]?.usedAt ||
    activationConflict;
  const history = activated
    ? rows.filter(
        (row) => row.usedAt || row.revokedAt || row.deliveryStatus === "SENT",
      )
    : rows;
  const canResend =
    can("USER_MANAGE") &&
    rows.length > 0 &&
    !activated &&
    !!user.temporaryPasswordExpiresAt;
  return (
    <section className="form-panel">
      <h3>Lời mời tài khoản</h3>
      <State {...query}>
        {activated && (
          <p role="status">
            {activationConflict
              ? message(error)
              : "Tài khoản đã được kích hoạt."}
          </p>
        )}
        {!activated && query.data?.configurationError && (
          <p role="status">
            Chưa thể gửi email: {query.data.configurationError}. Lời mời được
            giữ trong hàng đợi.
          </p>
        )}
        {history.map((row) => (
          <p key={row.invitationId}>
            {row.usedAt
              ? "Đã thiết lập mật khẩu"
              : row.revokedAt
                ? "Đã thu hồi"
                : row.deliveryStatus === "SENT"
                  ? "Đã gửi email"
                  : row.deliveryStatus === "FAILED"
                    ? "Gửi thất bại, đang chờ thử lại"
                    : "Chờ gửi email"}
            {" · "}
            {timestamp(row.createdAt)}
            {" · "}
            {row.attempts} lần thử
            {row.lastError && <small>{row.lastError}</small>}
          </p>
        ))}
        {canResend && (
          <button
            disabled={pending || query.loading}
            onClick={async () => {
              setPending(true);
              setError(null);
              try {
                await api(`invitations/users/${user.userId}/resend`, {
                  userRowVersion: user.rowVersion,
                });
              } catch (error) {
                setError(error);
                if (
                  !(error instanceof ApiError) ||
                  !["ACCOUNT_ALREADY_ACTIVATED", "STALE_ROW_VERSION"].includes(
                    error.code,
                  )
                )
                  return;
              } finally {
                setPending(false);
              }
              setRevision((x) => x + 1);
              changed();
            }}
          >
            Gửi lại lời mời
          </button>
        )}
      </State>
      {!activated && !!error && <AlertPopup>{message(error)}</AlertPopup>}
    </section>
  );
}
