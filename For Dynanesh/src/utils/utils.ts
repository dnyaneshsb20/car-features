import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import {
  Car as LucideCar,
} from "lucide-react";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Helper function to format dates as YYYY-MM-DD
 */
export const formatDateForAPI = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

/**
 * Helper function to calculate date range based on days back
 */
export const getDateRange = (daysBack: number): { start: string; end: string } => {
  const end = new Date();
  const start = new Date();
  start.setDate(start.getDate() - daysBack);

  return {
    start: formatDateForAPI(start),
    end: formatDateForAPI(end),
  };
};

/**
 * Format date string for compact display (e.g., "Jan 15")
 */
export const formatCompactDate = (dateStr: string): string => {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

export function cloneRow<T>(row: T): T {
  try {
    return structuredClone(row);
  } catch {
    return JSON.parse(JSON.stringify(row));
  }
}

/**
 * OEM_ICONS map and getOemIcon utility
 */
export const OEM_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  tata: LucideCar,
  renault: LucideCar,
  nissan: LucideCar,
  toyota: LucideCar,
  kia: LucideCar,
  mahindra: LucideCar,
  skoda: LucideCar,
  volkswagen: LucideCar,
  jeep: LucideCar,
  honda: LucideCar,
  hyundai: LucideCar,
  mg: LucideCar,
  suzuki: LucideCar,
  maruti: LucideCar,
  citroen: LucideCar,
};

export function getOemIcon(companyName: string, carModel = ""): React.ComponentType<{ className?: string }> {
  const name = (companyName || "").toLowerCase();
  const model = (carModel || "").toLowerCase();
  for (const key in OEM_ICONS) {
    if (name.includes(key) || model.includes(key)) return OEM_ICONS[key];
  }
  if (model.includes("xuv") || model.includes("thar") || model.includes("scorpio") || model.includes("bolero")) {
    return OEM_ICONS["mahindra"];
  }
  return LucideCar;
}