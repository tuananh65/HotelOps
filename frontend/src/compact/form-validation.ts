import { useEffect } from "react";
import { blockNonDigits } from "./whole-number";

/** Translate native constraints without replacing backend validation. */
export function useVietnameseValidation() {
  useEffect(() => {
    const isControl = (target: EventTarget | null) =>
      target instanceof HTMLInputElement ||
      target instanceof HTMLSelectElement ||
      target instanceof HTMLTextAreaElement;
    const isBlankRequired = (
      input: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
    ) =>
      input.required &&
      input.willValidate &&
      (input instanceof HTMLTextAreaElement ||
        (input instanceof HTMLInputElement &&
          ["text", "search", "email", "tel", "url"].includes(input.type) &&
          !/password/i.test(input.name) &&
          !input.autocomplete.includes("password"))) &&
      !input.value.trim();
    const clearTranslated = (input: EventTarget | null) => {
      if (isControl(input) && input.dataset.translatedValidity) {
        input.setCustomValidity("");
        delete input.dataset.translatedValidity;
      }
    };
    const invalid = (event: Event) => {
      const input = event.target;
      if (!isControl(input)) return;
      clearTranslated(input);
      const validity = input.validity;
      if (validity.customError || (validity.valid && !isBlankRequired(input)))
        return;
      let text = "Vui lòng kiểm tra thông tin đã nhập.";
      if (validity.valueMissing || isBlankRequired(input))
        text = "Vui lòng nhập hoặc chọn thông tin này.";
      else if (validity.typeMismatch)
        text =
          input instanceof HTMLInputElement && input.type === "email"
            ? "Địa chỉ email không hợp lệ."
            : "Thông tin không đúng định dạng.";
      else if (validity.tooShort)
        text = `Vui lòng nhập ít nhất ${(input as HTMLInputElement).minLength} ký tự.`;
      else if (validity.tooLong)
        text = `Chỉ nhập tối đa ${(input as HTMLInputElement).maxLength} ký tự.`;
      else if (validity.rangeUnderflow)
        text = `Giá trị phải từ ${(input as HTMLInputElement).min} trở lên.`;
      else if (validity.rangeOverflow)
        text = `Giá trị không được vượt quá ${(input as HTMLInputElement).max}.`;
      else if (validity.patternMismatch)
        text = input.title || "Thông tin không đúng định dạng yêu cầu.";
      else if (validity.badInput || validity.stepMismatch)
        text = "Chỉ nhập số nguyên.";
      input.setCustomValidity(text);
      input.dataset.translatedValidity = "true";
    };
    const clear = (event: Event) => {
      const input = event.target;
      if (!isControl(input)) return;
      clearTranslated(input);
      if (!input.validity.customError && isBlankRequired(input)) {
        input.setCustomValidity("Vui lòng nhập hoặc chọn thông tin này.");
        input.dataset.translatedValidity = "true";
      }
    };
    const submit = (event: Event) => {
      if (!(event.target instanceof HTMLFormElement) || event.target.noValidate) return;
      for (const input of Array.from(event.target.elements)) {
        if (!isControl(input) || !isBlankRequired(input)) continue;
        input.setCustomValidity("Vui lòng nhập hoặc chọn thông tin này.");
        input.dataset.translatedValidity = "true";
        event.preventDefault();
        event.stopPropagation();
        input.reportValidity();
        break;
      }
    };
    document.addEventListener("beforeinput", blockNonDigits, true);
    document.addEventListener("invalid", invalid, true);
    document.addEventListener("input", clear, true);
    document.addEventListener("change", clear, true);
    document.addEventListener("submit", submit, true);
    // React can change constraints without an input/change event on that field.
    const constraints = new MutationObserver((changes) => {
      for (const change of changes) clearTranslated(change.target);
    });
    constraints.observe(document.documentElement, {
      subtree: true,
      attributes: true,
      attributeFilter: [
        "required",
        "disabled",
        "readonly",
        "minlength",
        "maxlength",
        "min",
        "max",
        "step",
        "pattern",
        "type",
        "value",
      ],
    });
    return () => {
      constraints.disconnect();
      document.removeEventListener("beforeinput", blockNonDigits, true);
      document.removeEventListener("invalid", invalid, true);
      document.removeEventListener("input", clear, true);
      document.removeEventListener("change", clear, true);
      document.removeEventListener("submit", submit, true);
    };
  }, []);
}
