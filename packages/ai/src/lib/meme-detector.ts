interface TokenData {
  holderCount?: number;
  topHolderPct?: number;
}

const MEME_KEYWORDS = [
  "doge",
  "shib",
  "pepe",
  "bonk",
  "wif",
  "meme",
  "inu",
  "cat",
  "dog",
  "moon",
  "elon",
  "trump",
  "chad",
  "wojak",
  "frog",
  "based",
  "gigachad",
  "npc",
  "boden",
  "tremp",
];

export function detectMemeToken(data: TokenData, tokenSymbol: string): boolean {
  const symbolLower = tokenSymbol.toLowerCase();
  if (MEME_KEYWORDS.some((kw) => symbolLower.includes(kw))) return true;
  if ((data.holderCount ?? 0) > 5000 && (data.topHolderPct ?? 0) > 40)
    return true;
  return false;
}
