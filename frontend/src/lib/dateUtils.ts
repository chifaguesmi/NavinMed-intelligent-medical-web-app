type DateInput = string | number | Date | null | undefined;

function toDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();

    // Keep YYYY-MM-DD as a local date to avoid timezone day shift.
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const date = new Date(`${trimmed}T00:00:00`);
      return Number.isNaN(date.getTime()) ? null : date;
    }

    const date = new Date(trimmed);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function todayISO(): string {
  const date = new Date();
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function thisMonthISO(): string {
  const date = new Date();
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

export function toLocalISO(value: DateInput): string {
  const date = toDate(value);

  if (!date) {
    return "";
  }

  return [
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`,
  ].join("T");
}

export function formatDate(value: DateInput): string {
  const date = toDate(value);

  if (!date) {
    return "";
  }

  return date.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function formatHeure(value: DateInput): string {
  const date = toDate(value);

  if (!date) {
    return "";
  }

  return date.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDateHeure(value: DateInput): string {
  const date = toDate(value);

  if (!date) {
    return "";
  }

  return `${formatDate(date)} à ${formatHeure(date)}`;
}

export function formatRelativeTime(value: DateInput): string {
  const date = toDate(value);

  if (!date) {
    return "";
  }

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSeconds = Math.floor(Math.abs(diffMs) / 1000);
  const isFuture = diffMs < 0;

  if (diffSeconds < 30) {
    return "À l'instant";
  }

  const units: Array<[number, string]> = [
    [60, "seconde"],
    [60, "minute"],
    [24, "heure"],
    [30, "jour"],
    [12, "mois"],
  ];

  let valueToShow = diffSeconds;
  let unit = "seconde";

  for (const [limit, label] of units) {
    if (valueToShow < limit) {
      unit = label;
      break;
    }

    valueToShow = Math.floor(valueToShow / limit);
    unit = label;
  }

  if (valueToShow <= 0) {
    valueToShow = 1;
  }

  const plural = valueToShow > 1 && unit !== "mois" ? "s" : "";
  const text = `${valueToShow} ${unit}${plural}`;

  return isFuture ? `dans ${text}` : `il y a ${text}`;
}

export function formatRendezVous(value: DateInput): string {
  const date = toDate(value);

  if (!date) {
    return "";
  }

  return `${formatDate(date)} à ${formatHeure(date)}`;
}