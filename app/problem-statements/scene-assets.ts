export const assetRoot = "/images/mission-preview";

export const images = {
  overview: { file: "sunset-overview.png", source: "codex-clipboard-945f2037-4134-448c-a51f-b53d118d438f.png", size: [1672, 941] },
  alternate: { file: "sunset-alternate.png", source: "codex-clipboard-51a2f084-273c-4027-a001-55163dc6d49f.png", size: [1672, 941] },
  aerial: { file: "district-aerial.png", source: "codex-clipboard-ab47362f-b726-44c0-9e38-43f67ef9a31c.png", size: [1672, 941] },
  locations: { file: "location-sheet.png", source: "codex-clipboard-88228980-5bc6-43fb-960b-fd8118f76bd2.png", size: [588, 586] },
  characters: { file: "character-sheet.png", source: "codex-clipboard-1ff75bbd-30a7-446b-8865-4628e81acba3.png", size: [1448, 1086] },
  jasonBrief: { file: "jason-brief.png", source: "codex-clipboard-bc473bb2-4121-42ef-998d-505a6aaa0271.png", size: [1536, 1024] },
  luciaBrief: { file: "lucia-brief.png", source: "codex-clipboard-fd09c6a1-af88-4203-846e-1c2e6945d57b.png", size: [1672, 941] },
} as const;

type Point = readonly [number, number];
type Tile = { label: string; row: number; col: number; horizontalFocus?: number };
type Scene = { pin: Point; aerial: Point; location: Tile; character?: Tile & { name: "Jason" | "Lucia" } };

// Normalized pin-head centers from each 1672 × 941 aerial, before viewport cropping.
const point = (x: number, y: number): Point => [x / 1672, y / 941];
const tile = (label: string, row: number, col: number, horizontalFocus?: number): Tile => ({ label, row, col, horizontalFocus });

const radar = tile("Radar station road", 1, 1);
const coast = tile("Coastal road", 1, 2);
const wharf = tile("Marina wharf", 1, 3);
const bridge = tile("Waterfront bridge", 2, 1);
const junction = tile("City intersection", 2, 2);
const towers = tile("Downtown skyscrapers", 2, 3);
const residential = tile("Residential street", 3, 1);
const civic = tile("Round beachfront building", 3, 2);
const port = tile("Industrial port", 3, 3);

export const missionScenes: Record<string, Scene> = {
  "demo-001": { pin: point(1070,490), aerial: point(812,608), location: junction, character: { ...tile("Jason at the downtown intersection", 1, 3, .45), name: "Jason" } },
  "demo-002": { pin: point(419,561), aerial: point(1331,574), location: port, character: { ...tile("Lucia at the container terminal", 3, 3, .72), name: "Lucia" } },
  "demo-003": { pin: point(749,694), aerial: point(1112,785), location: coast, character: { ...tile("Jason at the beachfront resort", 3, 4, .76), name: "Jason" } },
  "demo-004": { pin: point(1205,247), aerial: point(466,215), location: radar, character: { ...tile("Jason below the radar station", 1, 1, .74), name: "Jason" } },
  "demo-005": { pin: point(1412,670), aerial: point(588,805), location: wharf, character: { ...tile("Lucia overlooking the marina", 2, 4, .37), name: "Lucia" } },
  "demo-006": { pin: point(1473,512), aerial: point(426,616), location: coast, character: { ...tile("Lucia along the coastal road", 1, 2, .34), name: "Lucia" } },
  "demo-007": { pin: point(881,599), aerial: point(1000,690), location: civic, character: { ...tile("Jason beside the beachfront building", 3, 2, .52), name: "Jason" } },
  "demo-008": { pin: point(1235,596), aerial: point(691,706), location: residential, character: { ...tile("Jason on the residential street", 1, 4, .42), name: "Jason" } },
  "demo-009": { pin: point(619,354), aerial: point(1100,366), location: bridge, character: { ...tile("Lucia at the waterfront bridge", 2, 1, .70), name: "Lucia" } },
  "demo-010": { pin: point(672,500), aerial: point(1100,532), location: junction },
  "demo-011": { pin: point(901,318), aerial: point(815,326), location: towers, character: { ...tile("Jason overlooking downtown", 2, 3, .76), name: "Jason" } },
  "demo-012": { pin: point(1252,406), aerial: point(541,469), location: junction, character: { ...tile("Lucia at the Arts Quarter intersection", 2, 2, .36), name: "Lucia" } },
};

export function tileFrame(kind: "locations" | "characters", shot: Tile) {
  // One-pixel insets on the original pixel grid keep the divider lines outside the frame.
  const x = kind === "locations" ? [1, 198, 394, 588] : [1, 364, 727, 1090, 1448];
  const y = kind === "locations" ? [1, 195, 392, 586] : [1, 275, 545, 817, 1086];
  const left = x[shot.col - 1] + 1;
  const top = y[shot.row - 1] + 1;
  const width = x[shot.col] - left - 6;
  const height = y[shot.row] - top - 5;
  const [sheetWidth, sheetHeight] = images[kind].size;
  return { left, top, width, height, sheetWidth, sheetHeight };
}
