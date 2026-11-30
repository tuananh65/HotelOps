import { useState } from "react";
import { AlertPopup } from "./alert-popup";

type Props = {
  recipient?: string;
  sender?: string;
  emailConfigured: boolean;
  configuredSender?: string;
  pending: boolean;
  error: string;
  submit: (form: HTMLFormElement) => Promise<void>;
  cancel: () => void;
};

/** Credentials stay in form controls for this request only. */
export default function ResetPasswordForm({
  recipient,
  sender,
  emailConfigured,
  configuredSender,
  pending,
  error,
  submit,
  cancel,
}: Props) {
  const [useGmail, setUseGmail] = useState(false);
  return (
    <form
      className="account-management-form"
      autoComplete="off"
      onSubmit={(event) => {
        event.preventDefault();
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
        <p>
          Người gửi mặc định: HotelOps &lt;
          {configuredSender || "founder@blackgrid.site"}&gt;
        </p>
        {!emailConfigured && !useGmail && (
          <AlertPopup>
            Dịch vụ email mặc định chưa được cấu hình. Liên hệ quản trị hệ thống
            hoặc dùng Gmail cho lần gửi này.
          </AlertPopup>
        )}
        <label>
          <input
            type="checkbox"
            checked={useGmail}
            onChange={(event) => setUseGmail(event.target.checked)}
          />
          Dùng Gmail hoặc Google Workspace cho lần gửi này
        </label>
        {useGmail && (
          <>
            <label>
              Gmail của Admin
              <input
                name="gmailAddress"
                type="email"
                required
                maxLength={254}
                defaultValue={sender || ""}
                placeholder="admin@gmail.com"
                autoComplete="off"
              />
            </label>
            <label>
              Mật khẩu ứng dụng Gmail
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
              Dùng mật khẩu ứng dụng 16 ký tự, không dùng mật khẩu đăng nhập
              Gmail.{" "}
              <a
                href="https://myaccount.google.com/apppasswords"
                target="_blank"
                rel="noopener noreferrer"
              >
                Tạo mật khẩu ứng dụng
              </a>{" "}
              (cần bật xác minh 2 bước). Người gửi là tài khoản Gmail này; thông
              tin chỉ dùng cho lần gửi hiện tại.
            </p>
          </>
        )}
        <label>
          Mật khẩu HotelOps của bạn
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
            disabled={pending || !recipient || (!emailConfigured && !useGmail)}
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
