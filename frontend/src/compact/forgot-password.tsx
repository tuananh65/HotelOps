import { useState } from "react";
import { UserRound } from "lucide-react";
import { Dialog } from "./ui";

export default function ForgotPassword({ close }: { close: () => void }) {
  const [identifier, setIdentifier] = useState("");
  const [done, setDone] = useState(false);
  return (
    <Dialog
      title="Quên mật khẩu"
      className="login-recovery-dialog"
      close={close}
    >
      {done ? (
        <>
          <p role="status">
            Nếu bạn cần đặt lại mật khẩu, vui lòng liên hệ quản trị viên.
          </p>
          <button className="back-navigation" onClick={close}>
            Quay lại đăng nhập
          </button>
        </>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            // UC-001 / MSG14: no lookup, email or reset token, regardless of the identifier.
            setDone(true);
          }}
        >
          <p>
            Nhập tên đăng nhập hoặc email để xem hướng dẫn đặt lại mật khẩu.
          </p>
          <label htmlFor="recovery-username">
            Tên đăng nhập hoặc email
            <span className="login-input-wrap">
              <UserRound aria-hidden="true" size={20} />
              <input
                id="recovery-username"
                autoComplete="username"
                placeholder="Nhập tên đăng nhập hoặc email"
                required
                maxLength={254}
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
              />
            </span>
          </label>
          <div className="recovery-actions">
            <button type="button" className="danger" onClick={close}>
              Hủy
            </button>
            <button className="primary" disabled={!identifier.trim()}>
              Xem hướng dẫn
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
