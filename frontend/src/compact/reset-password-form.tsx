import { AlertPopup } from "./alert-popup";

type Props = {
  recipient?: string;
  sender?: string;
  pending: boolean;
  error: string;
  submit: (form: HTMLFormElement) => Promise<void>;
  cancel: () => void;
};

/** Credentials stay in form controls for this request only. */
export default function ResetPasswordForm({
  recipient,
  sender,
  pending,
  error,
  submit,
  cancel,
}: Props) {
  const hasSender =
    !!sender &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sender) &&
    sender.length <= 254;
  return (
    <form
      className="account-management-form"
      autoComplete="off"
      onSubmit={(event) => {
        event.preventDefault();
        if (pending || !recipient || !hasSender) return;
        void submit(event.currentTarget);
      }}
    >
      <fieldset disabled={pending}>
        <h3>Gửi mật khẩu tạm qua email</h3>
        <label>
          Email người nhận
          <input
            type="email"
            value={recipient || ""}
            readOnly
            placeholder="Chưa có email"
          />
        </label>
        {!recipient && (
          <AlertPopup>
            Hãy bổ sung email trong phần Chỉnh sửa thông tin.
          </AlertPopup>
        )}
        {!hasSender && (
          <AlertPopup>
            Hãy cập nhật email Gmail hoặc Google Workspace hợp lệ trong thông
            tin tài khoản admin đang đăng nhập trước khi gửi.
          </AlertPopup>
        )}
        <label>
          Mã xác nhận
          <input
            name="gmailAppPassword"
            type="password"
            required
            maxLength={64}
            autoComplete="new-password"
            spellCheck={false}
            aria-describedby="gmail-password-help"
          />
        </label>
        <p id="gmail-password-help">
          Nhập mật khẩu ứng dụng Gmail 16 ký tự của email tài khoản admin đang
          đăng nhập. Đây không phải mã OTP hoặc mật khẩu đăng nhập Gmail.{" "}
          <a
            href="https://myaccount.google.com/apppasswords"
            target="_blank"
            rel="noopener noreferrer"
          >
            Tạo mật khẩu ứng dụng
          </a>{" "}
          (cần bật xác minh 2 bước). Mã chỉ dùng cho lần gửi hiện tại.
        </p>
        <label>
          Mật khẩu tài khoản admin
          <input
            name="adminPassword"
            type="password"
            required
            maxLength={1024}
            autoComplete="current-password"
          />
        </label>
        <label>
          Lý do đặt lại mật khẩu
          <textarea name="reason" required minLength={10} maxLength={2000} />
        </label>
        <p>
          Xác nhận đặt lại mật khẩu cho tài khoản này? Mật khẩu tạm có hiệu lực
          24 giờ. Người nhận phải đổi mật khẩu khi đăng nhập; các phiên cũ sẽ
          kết thúc.
        </p>
        {error && <AlertPopup>{error}</AlertPopup>}
        <div className="toolbar">
          <button
            className="primary"
            disabled={pending || !recipient || !hasSender}
          >
            {pending ? "Đang gửi…" : "Xác nhận và gửi email"}
          </button>
          <button type="button" onClick={cancel}>
            Hủy
          </button>
        </div>
      </fieldset>
    </form>
  );
}
