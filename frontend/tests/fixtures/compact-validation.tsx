import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { useVietnameseValidation } from "../../src/compact/form-validation";

function ValidationFixture() {
  useVietnameseValidation();
  const [submitted, setSubmitted] = useState(0);
  const [result, setResult] = useState("PASS");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setSubmitted(submitted + 1);
      }}
    >
      <label>
        Tên
        <input name="name" required maxLength={200} />
      </label>
      <label>
        Email
        <input
          type="email"
          name="email"
          required
          defaultValue="test@example.com"
        />
      </label>
      <label>
        Số lượng
        <input
          type="number"
          name="quantity"
          min={1}
          max={10}
          step={1}
          required
          defaultValue={1}
        />
      </label>
      <label>
        Mã
        <input name="code" pattern="[A-Z]+" defaultValue="A" />
      </label>
      <label>
        Lựa chọn
        <select name="choice" required defaultValue="ok">
          <option value="">Chọn</option>
          <option value="ok">Hợp lệ</option>
        </select>
      </label>
      <button>Lưu</button>
      <label>
        Kết quả
        <select
          name="result"
          value={result}
          onChange={(event) => setResult(event.target.value)}
        >
          <option value="PASS">Đạt</option>
          <option value="FAIL">Không đạt</option>
        </select>
      </label>
      <label>
        Ghi chú
        <textarea name="note" required={result === "FAIL"} maxLength={2000} />
      </label>
      <output aria-label="Số lần gửi">{submitted}</output>
    </form>
  );
}
createRoot(document.getElementById("root")!).render(<ValidationFixture />);
