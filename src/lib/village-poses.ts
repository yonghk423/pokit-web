// Numeric indexes travel through presence, tab storage and chat. Append only.
// faceX centers the head in the 36px chat portrait, including mirrored poses.
export const poses = [
  { id: "browsing", status: "browsing", faceX: 19 },
  { id: "seated-reader", status: "reading", faceX: 26 },
  { id: "seated-coffee", status: "break", faceX: 11 },
  { id: "neighbor", status: "browsing", faceX: 18 },
  { id: "standing-reader", status: "reading", faceX: 17 },
  { id: "coffee-to-go", status: "break", faceX: 18 },
  { id: "red-beret", status: "browsing", faceX: 19 },
  { id: "blue-jacket", status: "reading", faceX: 20 },
  { id: "mint-tote", status: "browsing", faceX: 18 },
  { id: "yellow-beanie", status: "reading", faceX: 13 },
  { id: "lavender-tea", status: "break", faceX: 8 },
  { id: "green-umbrella", status: "browsing", faceX: 17 },
  { id: "teal-scarf", status: "reading", faceX: 20 },
  { id: "navy-cap", status: "browsing", faceX: 20 },
  { id: "berry-skirt", status: "break", faceX: 19 },
  { id: "newspaper", status: "reading", faceX: -2 },
  { id: "lime-headphones", status: "reading", faceX: 16 },
  { id: "raincoat", status: "browsing", faceX: 15 },
  { id: "sketchbook", status: "browsing", faceX: 13 },
  { id: "teal-satchel", status: "reading", faceX: 17 },
  { id: "laptop", status: "break", faceX: 5 },
  { id: "green-hood", status: "break", faceX: 21 },
  { id: "gold-scarf", status: "reading", faceX: 17 },
  { id: "indigo-books", status: "browsing", faceX: 18 },
  { id: "yellow-pack", status: "browsing", faceX: 17 },
  { id: "blue-dress", status: "break", faceX: 15 },
  { id: "art-book", status: "reading", faceX: 21 },
  { id: "sky-visor", status: "break", faceX: 10 },
  { id: "sage-stripes", status: "break", faceX: 20 },
  { id: "purple-journal", status: "reading", faceX: 10 },
  { id: "lemon-purse", status: "browsing", faceX: 19 },
  { id: "green-book", status: "reading", faceX: 19 },
  { id: "coral-camera", status: "break", faceX: 19 },
  { id: "blue-knit", status: "break", faceX: 5 },
  { id: "tulips", status: "browsing", faceX: 20 },
  { id: "violet-skater", status: "break", faceX: 16 },
] as const;

export function isCafePose(value: number) {
  return Number.isInteger(value) && value >= 0 && value < poses.length;
}
