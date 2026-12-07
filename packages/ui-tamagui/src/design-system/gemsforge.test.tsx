// GemsForge/ui#14: the config takes the GemsForge brand from the generated tokens, the sand palette is
// renamed from wireframe with the old names kept as aliases, and the Console's own themes are unchanged.
import { render, screen } from "@testing-library/react";
import { TamaguiProvider, Theme } from "tamagui";
import { describe, expect, it } from "vitest";
import tokens from "@gemsforge/tokens/tokens.json" with { type: "json" };
import { GemButton } from "../components/ui/GemButton";
import { gemColors, gemsforgeTokens, sandColors, sandRadii, sandSpacing, tamaguiConfig, wireframeRadii, wireframeSpacing } from "./tamagui.config";

const brand = tokens.themes.gemsforge.modes;

describe("GemsForge tokens in the Tamagui config", () => {
  it("adds light and dark GemsForge sub-themes with the token colours", () => {
    for (const mode of ["light", "dark"] as const) {
      const theme = tamaguiConfig.themes[`${mode}_gemsforge`];
      const t = brand[mode];
      expect(theme.background.val).toBe(t.bg);
      expect(theme.color.val).toBe(t.ink);
      expect(theme.action.val).toBe(t.accent);
      expect(theme.actionText.val).toBe(t["on-accent"]);
      expect(theme.surface.val).toBe(t.surface);
      expect(theme.controlBorder.val).toBe(t["control-line"]);
      expect(theme.focus.val).toBe(t.focus);
      expect(theme.danger.val).toBe(t.danger);
    }
  });

  it("adds the gf space, size and radius steps and the gemsforge font from the tokens", () => {
    const { tokens: t } = tamaguiConfig;
    expect(t.space.gf4.val).toBe(16);
    expect(t.size.gfTargetMin.val).toBe(44);
    expect(t.radius.gfCtl.val).toBe(10);
    expect(t.radius.gfCard.val).toBe(16);
    expect(tamaguiConfig.fonts.gemsforge.family).toBe(tokens.scales.font.sans);
    expect(gemsforgeTokens.themes.light_gemsforge.accent).toBe(tokens.brand.forest);
  });

  it("keeps the Console's own themes and tokens as they were", () => {
    expect(tamaguiConfig.themes.dark.background.val).toBe("#0b171c");
    expect(tamaguiConfig.themes.light.background.val).toBe("#fbfaf4");
    expect(tamaguiConfig.themes.knowledge.background.val).toBe("#f2f3e7");
    expect(tamaguiConfig.tokens.radius.gemControl.val).toBe(8);
  });

  it("renames the wireframe palette to sand and keeps the old names as aliases", () => {
    expect(sandColors.sandCanvas).toBe("#fbfaf4");
    for (const [key, value] of Object.entries(sandColors)) {
      const old = key.replace(/^sand/, "wireframe") as keyof typeof gemColors;
      expect(gemColors[key as keyof typeof gemColors]).toBe(value);
      expect(gemColors[old]).toBe(value);
      expect(tamaguiConfig.tokens.color[old].val).toBe(value);
    }
    expect(wireframeSpacing).toBe(sandSpacing);
    expect(wireframeRadii).toBe(sandRadii);
    expect(tamaguiConfig.tokens.space.sandPane.val).toBe(tamaguiConfig.tokens.space.wireframePane.val);
    expect(tamaguiConfig.tokens.radius.sandCard.val).toBe(tamaguiConfig.tokens.radius.wireframeCard.val);
  });

  it("renders a component under <Theme name=\"gemsforge\">", () => {
    render(
      <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
        <Theme name="gemsforge">
          <GemButton>Save record</GemButton>
        </Theme>
      </TamaguiProvider>,
    );
    const button = screen.getByRole("button", { name: "Save record" });
    expect(button.closest(".t_gemsforge, [class*='t_light_gemsforge']")).not.toBeNull();
  });
});
