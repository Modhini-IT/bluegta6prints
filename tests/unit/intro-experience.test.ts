import { describe, expect, it } from "vitest";
import { shouldPlayIntro } from "@/lib/intro-experience";

describe("Blueprints intro eligibility", () => {
  it("plays on a first homepage entry when motion is allowed", () => {
    expect(
      shouldPlayIntro({
        pathname: "/",
        hasPlayed: false,
        reducedMotion: false,
      }),
    ).toBe(true);
  });

  it.each([
    { pathname: "/events", hasPlayed: false, reducedMotion: false },
    { pathname: "/", hasPlayed: true, reducedMotion: false },
    { pathname: "/", hasPlayed: false, reducedMotion: true },
  ])("skips the intro for $pathname with prior/reduced-motion state", (state) => {
    expect(shouldPlayIntro(state)).toBe(false);
  });
});
