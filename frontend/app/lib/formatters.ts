const monthFormatter = new Intl.DateTimeFormat("en-GB", {
  month: "short",
  day: "2-digit",
  year: "numeric",
});

export function formatPhoneNumber(phone: string | null | undefined): string {
  if (!phone) {
    return "Not set";
  }

  const digits = phone.replace(/\D/g, "");
  const normalized = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;

  if (normalized.length !== 10) {
    return phone;
  }

  const areaCode = normalized.slice(0, 3);
  const centralOffice = normalized.slice(3, 6);
  const station = normalized.slice(6);
  return `+1 (${areaCode})-${centralOffice}-${station}`;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) {
    return "Not set";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return monthFormatter.format(date).replace(/,/g, "");
}

export function formatSin(value: string | null | undefined): string {
  if (!value) {
    return "Not set";
  }

  const digits = value.replace(/\D/g, "");
  if (digits.length !== 9) {
    return value;
  }

  return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
}
