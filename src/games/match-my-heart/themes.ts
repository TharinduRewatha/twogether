export type MemoryThemeId = "hearts" | "romantic" | "animals" | "travel" | "cute" | "memories";

export const MEMORY_THEMES: Record<Exclude<MemoryThemeId, "memories">, { name: string; symbols: string[] }> = {
  hearts: {
    name: "Hearts",
    symbols: ["❤️", "🧡", "💛", "💚", "💙", "💜", "🤎", "🖤", "🤍", "💖", "💗", "💓", "💞", "💕", "💘", "💝", "💟", "❣️", "💌", "❤️‍🔥", "🩷", "🩵", "🩶", "💋"],
  },
  romantic: {
    name: "Romantic Symbols",
    symbols: ["🌹", "💐", "🍫", "🥂", "🕯️", "💍", "🎁", "🌙", "⭐", "🎀", "🍓", "🧸", "🦢", "🎻", "📜", "🔐", "🗝️", "🌷", "🍷", "🎶", "💎", "🌸", "☕", "🍰"],
  },
  animals: {
    name: "Animals",
    symbols: ["🐶", "🐱", "🐰", "🦊", "🐻", "🐼", "🐨", "🐯", "🦁", "🐮", "🐷", "🐸", "🐵", "🐧", "🐦", "🦉", "🦋", "🐢", "🐙", "🦄", "🐝", "🐬", "🦒", "🦔"],
  },
  travel: {
    name: "Travel",
    symbols: ["✈️", "🗼", "🗽", "🏝️", "🗻", "🏰", "🎡", "🚂", "⛵", "🏕️", "🌋", "🏜️", "🎢", "🚲", "🧳", "🗺️", "🧭", "🌉", "🛶", "🚁", "🏯", "⛩️", "🕌", "🌅"],
  },
  cute: {
    name: "Cute Things",
    symbols: ["🍩", "🧁", "🍭", "🍦", "🌈", "☁️", "🎈", "🪁", "🍒", "🍑", "🌻", "🍄", "🐣", "🫶", "😽", "🥰", "🍪", "🧃", "🎠", "🪄", "🌼", "🫧", "🍡", "🥨"],
  },
};

export const THEME_OPTIONS: Array<{ id: MemoryThemeId; name: string; preview: string }> = [
  { id: "hearts", name: "Hearts", preview: "💖" },
  { id: "romantic", name: "Romantic", preview: "🌹" },
  { id: "animals", name: "Animals", preview: "🐼" },
  { id: "travel", name: "Travel", preview: "✈️" },
  { id: "cute", name: "Cute", preview: "🧁" },
  { id: "memories", name: "Our Photos", preview: "📸" },
];
