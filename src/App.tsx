import { useState } from "react";
import { Route, Routes, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { clearWikiCaches } from "./wiki/resolve";
import { readUniverseSeed, writeUniverseSeed } from "./wiki/settings";
import { AboutPage } from "./wiki/ui/AboutPage";
import { AllPagesPage } from "./wiki/ui/AllPagesPage";
import { ArticlePage } from "./wiki/ui/ArticlePage";
import { CategoryPage } from "./wiki/ui/CategoryPage";
import { MainPage } from "./wiki/ui/MainPage";
import { NotFoundPage } from "./wiki/ui/NotFoundPage";
import { RandomPage } from "./wiki/ui/RandomPage";
import { RecentPage } from "./wiki/ui/RecentPage";
import { SearchPage } from "./wiki/ui/SearchPage";
import { SettingsPage } from "./wiki/ui/SettingsPage";
import { SiteShell } from "./wiki/ui/SiteShell";

function EntityArticleRoute() {
  const { universeSeed = "", "*": path = "" } = useParams();
  const seed = Number(universeSeed);
  return <ArticlePage entityPath={`${universeSeed}/${path}`} universeSeed={seed} />;
}

function ConceptArticleRoute({ universeSeed }: { universeSeed: number }) {
  const { kind = "", slug = "" } = useParams();
  return <ArticlePage entityPath={`concept/${kind}/${slug}`} universeSeed={universeSeed} />;
}

export default function App() {
  const [universeSeed, setUniverseSeed] = useState(readUniverseSeed);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  function applySeed(seed: number) {
    writeUniverseSeed(seed);
    clearWikiCaches();
    setUniverseSeed(seed);
    navigate("/");
  }

  return (
    <SiteShell universeSeed={universeSeed} searchQuery={searchParams.get("q") ?? ""}>
      <Routes>
        <Route path="/" element={<MainPage universeSeed={universeSeed} />} />
        <Route path="/settings" element={<SettingsPage currentSeed={universeSeed} onApply={applySeed} />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/search" element={<SearchPage universeSeed={universeSeed} />} />
        <Route path="/random" element={<RandomPage universeSeed={universeSeed} />} />
        <Route path="/special/recent" element={<RecentPage />} />
        <Route path="/special/all-pages" element={<AllPagesPage universeSeed={universeSeed} />} />
        <Route path="/wiki/concept/:kind/:slug" element={<ConceptArticleRoute universeSeed={universeSeed} />} />
        <Route path="/wiki/:universeSeed/category/*" element={<CategoryPage />} />
        <Route path="/wiki/:universeSeed/*" element={<EntityArticleRoute />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </SiteShell>
  );
}
