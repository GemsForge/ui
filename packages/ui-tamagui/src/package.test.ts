// The built package (GemsForge/ui#47), imported by name the way a Vite app does: exports, the compiled
// components, the generated GemsForge theme and the logo image all resolve from dist/.
import * as pkg from "@gemsforge/ui-tamagui";

describe("published build", () => {
  it("exports the components, config and GemsForge tokens", () => {
    for (const name of ["GemButton", "GemCard", "GemLogo", "GemTextField", "GSelectField", "gemsforgeTokens", "sandColors"]) {
      expect(pkg).toHaveProperty(name);
    }
    expect(Object.keys(pkg.gemsforgeTokens.themes)).toContain("light_gemsforge");
  });
});
