import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { MainPage } from "../ui/MainPage";
import { SettingsPage } from "../ui/SettingsPage";
import { SiteShell } from "../ui/SiteShell";

describe("wiki shell", () => {
  it("renders the main page seed and settings link", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MainPage
          universeSeed={42077}
          initialFeatured={{ title: "Featured", path: "42077/g/0/0/0", lead: "Lead.", figure: null }}
        />
      </MemoryRouter>,
    );
    expect(html).toContain("42077");
    expect(html).toContain("/settings");
    expect(html).toContain("Featured");
  });

  it("renders settings controls", () => {
    const html = renderToStaticMarkup(
      <SettingsPage currentSeed={42077} onApply={() => undefined} />,
    );
    expect(html).toContain("Universe seed");
    expect(html).toContain("Apply seed");
    expect(html).toContain("Randomise");
    expect(html).toContain("Reset to default");
  });

  it("renders the navigation shell", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SiteShell universeSeed={42077}>
          <p>Child</p>
        </SiteShell>
      </MemoryRouter>,
    );
    expect(html).toContain("Main page");
    expect(html).toContain("Random article");
    expect(html).toContain("Settings");
    expect(html).toContain("Child");
  });
});
