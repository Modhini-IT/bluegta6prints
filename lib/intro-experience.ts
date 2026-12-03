export function shouldPlayIntro({
  pathname,
  hasPlayed,
  reducedMotion,
}: {
  pathname: string;
  hasPlayed: boolean;
  reducedMotion: boolean;
}) {
  return pathname === "/" && !hasPlayed && !reducedMotion;
}
