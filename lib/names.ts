// lib/names.ts
export function shortName(name: string) {
    if (!name) return "";
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0]; // single token fallback
    const firstInitial = parts[0].charAt(0).toUpperCase();
    const last = parts[parts.length - 1];
    return `${firstInitial} ${last}`;
  }