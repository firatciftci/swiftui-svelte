export type Commit =
  | { kind: "value"; value: number }
  | { kind: "cleared" }
  | { kind: "rejected" };

type Reading = { sign: string; whole: string; fraction: string | null };

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value != null && !Array.isArray(value);
}

function integerOf(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value)
    ? value
    : null;
}

export function numberOptions(
  format: unknown,
): Intl.NumberFormatOptions | null {
  if (!isRecord(format)) return null;
  const options: Intl.NumberFormatOptions = {};
  const { currency } = format;
  if (format.style === "percent") options.style = "percent";
  else if (
    typeof currency === "string" &&
    format.style === "currency" &&
    /^[a-z]{3}$/i.test(currency)
  ) {
    options.style = "currency";
    options.currency = currency;
  }
  const minimum = integerOf(format.minimumFractionDigits);
  const maximum = integerOf(format.maximumFractionDigits);
  if (minimum != null || maximum != null) {
    const lower = Math.min(Math.max(minimum ?? 0, 0), 20);
    options.minimumFractionDigits = lower;
    options.maximumFractionDigits = Math.max(
      lower,
      Math.min(maximum ?? 20, 20),
    );
  } else if (options.style !== "currency") {
    options.maximumFractionDigits = 6;
  }
  return options;
}

const tokenTypes = new Set(["currency", "percentSign", "literal"]);

export class NumberText {
  readonly #format: Intl.NumberFormat;
  readonly #isPercent: boolean;
  readonly #tokens: Array<string>;
  readonly #groups = new Set<string>();
  readonly #minus = new Set(["-", "−"]);
  readonly #digits = new Map<string, string>();
  readonly #decimal: string;

  constructor(options: Intl.NumberFormatOptions, locale?: string) {
    this.#format = new Intl.NumberFormat(locale, options);
    const { locale: resolved, numberingSystem } =
      this.#format.resolvedOptions();
    this.#isPercent = options.style === "percent";
    this.#tokens = this.#collect(options.currency);
    const plain = new Intl.NumberFormat(resolved, {
      numberingSystem,
      minimumFractionDigits: 1,
    });
    for (const part of plain.formatToParts(1_234_567.5)) {
      if (part.type === "group") this.#groups.add(part.value);
    }
    this.#decimal =
      plain.formatToParts(1.5).find((part) => part.type === "decimal")?.value ??
      ".";
    const digits = new Intl.NumberFormat(resolved, {
      numberingSystem,
      useGrouping: false,
    });
    for (let digit = 0; digit < 10; digit += 1)
      this.#digits.set(digits.format(digit), String(digit));
  }

  #collect(currency: string | undefined): Array<string> {
    const tokens = new Set<string>();
    if (currency != null) tokens.add(currency.toUpperCase());
    for (const value of [-1_234_567.5, 1]) {
      for (const { type, value: text } of this.#format.formatToParts(value)) {
        if (type === "minusSign") this.#minus.add(text);
        else if (type === "group") this.#groups.add(text);
        else if (tokenTypes.has(type) && text.trim() !== "")
          tokens.add(text.trim());
      }
    }
    return [...tokens].toSorted((a, b) => b.length - a.length);
  }

  #digitOf(character: string): string | null {
    return (
      this.#digits.get(character) ?? (/^\d$/.test(character) ? character : null)
    );
  }

  #read(reading: Reading, character: string): boolean {
    const digit = this.#digitOf(character);
    if (digit != null) {
      if (reading.fraction == null) reading.whole += digit;
      else reading.fraction += digit;
      return true;
    }
    if (/\s/u.test(character)) return true;
    if (reading.fraction == null) {
      if (character === this.#decimal) {
        reading.fraction = "";
        return true;
      }
      if (reading.whole !== "" && this.#groups.has(character)) return true;
    }
    if (reading.sign !== "" || reading.whole !== "" || reading.fraction != null)
      return false;
    if (this.#minus.has(character)) reading.sign = "-";
    else if (character === "+") reading.sign = "+";
    else return false;
    return true;
  }

  string(value: number): string {
    return this.#format.format(value);
  }

  commit(text: string): Commit {
    let rest = text;
    for (const token of this.#tokens) rest = rest.replaceAll(token, " ");
    if (rest.trim() === "")
      return { kind: text.trim() === "" ? "cleared" : "rejected" };
    const reading: Reading = { sign: "", whole: "", fraction: null };
    for (const character of rest) {
      if (!this.#read(reading, character)) return { kind: "rejected" };
    }
    const { sign, whole, fraction } = reading;
    if (whole === "" && (fraction ?? "") === "") return { kind: "rejected" };
    const exponent = this.#isPercent ? "e-2" : "";
    const value = Number(
      `${sign === "-" ? "-" : ""}${whole === "" ? "0" : whole}.${fraction ?? ""}0${exponent}`,
    );
    return Number.isFinite(value)
      ? { kind: "value", value }
      : { kind: "rejected" };
  }
}
