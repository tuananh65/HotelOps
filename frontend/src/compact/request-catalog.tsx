import { useState } from "react";
import { Empty } from "./ui";

export type RequestForm = {
  name: string;
  description: string;
  open: () => void;
};

function normalize(text: string) {
  return text.toLocaleLowerCase("vi").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
}

export default function RequestCatalog({ forms }: { forms: RequestForm[] }) {
  const [search, setSearch] = useState("");
  const term = normalize(search.trim());
  const visible = forms.filter((form) =>
    normalize(form.name + " " + form.description).includes(term),
  );
  return (
    <section className="panel request-panel" aria-label="Danh sách loại đơn">
      <label>
        Tìm loại đơn
        <input
          type="search"
          placeholder="Tên loại đơn hoặc mục đích"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </label>
      {visible.length ? (
        <table className="request-table request-catalog">
          <thead>
            <tr>
              <th>STT</th>
              <th>Loại đơn</th>
              <th>Mục đích</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((form, index) => (
              <tr key={form.name}>
                <td data-label="STT">{index + 1}</td>
                <td data-label="Loại đơn"><strong>{form.name}</strong></td>
                <td data-label="Mục đích">{form.description}</td>
                <td>
                  <button className="primary" aria-label={`Tạo ${form.name.toLocaleLowerCase("vi")}`} onClick={form.open}>
                    Tạo đơn
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <Empty>Không tìm thấy loại đơn phù hợp.</Empty>
      )}
    </section>
  );
}
