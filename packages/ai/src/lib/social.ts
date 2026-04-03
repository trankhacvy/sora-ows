export interface SocialMention {
  source: string;
  text: string;
  timestamp: number;
}

export async function fetchSocialMentions(
  _token: string,
): Promise<SocialMention[]> {
  return [];
}
