export function duration(seconds: number) {
  return seconds < 60
    ? seconds + " с"
    : Math.floor(seconds / 3600) +
        " ч " +
        Math.floor((seconds % 3600) / 60) +
        " мин";
}

export function formatNumber(value: number) {
  return value ? value.toLocaleString("ru-RU") : "—";
}
