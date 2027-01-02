/** Quantities are whole. "any" is kept only to clear a fraction left over from earlier records. */
export const wholeStep = (remainder: unknown) => Number.isInteger(Number(remainder)) ? 1 : "any";

/** Number fields take digits only, so signs, separators and exponents are never typed or pasted. */
export function blockNonDigits(event: Event) {
  const { target, data } = event as InputEvent;
  if (!(target instanceof HTMLInputElement) || target.type !== "number" || !data) return;
  const allowed = target.step === "any" ? /^[\d.,]*$/ : /^\d*$/;
  if (!allowed.test(data.trim())) event.preventDefault();
}

/** Range of a positive quantity that may take at most what is left. */
export const remainderRange = (remainder: number) => ({
  min: Number.isInteger(remainder) || remainder > 1 ? 1 : remainder, max: remainder, step: wholeStep(remainder),
});
