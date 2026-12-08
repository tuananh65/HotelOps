import { useState } from "react";

export default function ShiftTimePicker({
  name,
  label,
  minutes,
  allowMidnight = false,
  disabled = false,
}: {
  name: string;
  label: string;
  minutes: number;
  allowMidnight?: boolean;
  disabled?: boolean;
}) {
  const [clock, setClock] = useState(() => ({
    hour: Math.floor((minutes > 1440 ? minutes % 1440 : minutes) / 60),
    minute: minutes % 60,
    day: minutes > 1440 ? 1 : 0,
  }));
  const { hour, minute, day } = clock;
  const two = (n: number) => String(n).padStart(2, "0");
  return (
    <fieldset className="shift-time-picker" disabled={disabled}>
      <legend>{label}</legend>
      <input
        type="hidden"
        name={name}
        value={`${two(hour + day * 24)}:${two(minute)}`}
      />
      <div className="actions">
        <label>
          Giờ
          <select
            aria-label={`${label} — giờ`}
            value={hour}
            onChange={(e) => {
              const h = Number(e.target.value);
              setClock({ ...clock, hour: h, minute: h === 24 ? 0 : minute });
            }}
          >
            {Array.from(
              { length: allowMidnight && day === 0 ? 25 : 24 },
              (_, h) => (
                <option key={h} value={h}>
                  {two(h)}
                </option>
              ),
            )}
          </select>
        </label>
        <label>
          Phút
          <select
            aria-label={`${label} — phút`}
            value={minute}
            disabled={disabled || hour === 24}
            onChange={(e) =>
              setClock({ ...clock, minute: Number(e.target.value) })
            }
          >
            {Array.from({ length: 60 }, (_, m) => (
              <option key={m} value={m}>
                {two(m)}
              </option>
            ))}
          </select>
        </label>
        {allowMidnight && (
          <label>
            Ngày kết thúc
            <select
              aria-label={`${label} — ngày`}
              value={day}
              onChange={(e) =>
                setClock({
                  ...clock,
                  day: Number(e.target.value),
                  hour: hour % 24,
                })
              }
            >
              <option value={0}>Cùng ngày</option>
              <option value={1}>Ngày hôm sau</option>
            </select>
          </label>
        )}
      </div>
    </fieldset>
  );
}
