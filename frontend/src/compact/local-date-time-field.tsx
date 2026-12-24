import { useRef, useState } from "react";
import "./local-date-time-field.css";

const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const minutes = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));

type DateTimeParts = { date: string; hour: string; minute: string };

function localValue({ date, hour, minute }: DateTimeParts) {
  return date && hour && minute ? `${date}T${hour}:${minute}` : "";
}

export default function LocalDateTimeField({
  label,
  name,
  defaultValue = "",
  required = false,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  required?: boolean;
}) {
  const [parts, setParts] = useState(() => ({
    date: defaultValue.slice(0, 10),
    hour: defaultValue.slice(11, 13),
    minute: defaultValue.slice(14, 16),
  }));
  const output = useRef<HTMLInputElement>(null);
  const needsAll = required || Boolean(parts.date || parts.hour || parts.minute);

  function update(next: DateTimeParts) {
    // The request draft reads FormData during this same change event.
    output.current!.value = localValue(next);
    setParts(next);
  }

  return (
    <fieldset className="local-date-time">
      <legend>{label}</legend>
      <input ref={output} type="hidden" name={name} value={localValue(parts)} />
      <div>
        <input
          type="date"
          aria-label={`${label} — ngày`}
          value={parts.date}
          required={needsAll}
          onChange={(e) => update({ ...parts, date: e.target.value })}
        />
        <span>
          <select
            aria-label={`${label} — giờ`}
            value={parts.hour}
            required={needsAll}
            onChange={(e) => update({ ...parts, hour: e.target.value })}
          >
            <option value="">Giờ</option>
            {hours.map((hour) => <option key={hour}>{hour}</option>)}
          </select>
          :
          <select
            aria-label={`${label} — phút`}
            value={parts.minute}
            required={needsAll}
            onChange={(e) => update({ ...parts, minute: e.target.value })}
          >
            <option value="">Phút</option>
            {minutes.map((minute) => <option key={minute}>{minute}</option>)}
          </select>
        </span>
      </div>
    </fieldset>
  );
}
