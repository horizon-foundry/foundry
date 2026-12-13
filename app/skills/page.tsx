import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { StageRail } from "@/components/StageRail";
import { CommandField } from "@/components/CommandField";
import { REPO_SLUG, spellCount } from "@/lib/site";
import { countedSkills } from "@/lib/skills";
import { pageMetadata } from "@/lib/page-metadata";

// The count is the directories' minus the front door, spelled out, so the
// description and the h1 follow the suite without a second edit.
const skillCount = countedSkills().length;

export const metadata = pageMetadata({
  title: "Skills",
  description: `${spellCount(skillCount)} Foundry Claude Code skills and one command, grouped by when they help: before you build, while you build, and before you ship.`,
  path: "/skills",
});

// The directory in the homepage's grammar: the h1, the lede and the install
// command, then the same stage rail with each skill's tagline under its
// command. The rail sits straight under the h1, so its stage titles are h2.
export default function SkillsIndex() {
  return (
    <>
      <SiteHeader />
      <main id="main" data-ground="ink">
        <section
          className="skills-head"
          data-ground="slate"
          aria-labelledby="skills-heading"
        >
          <div className="wrap">
            <h1 id="skills-heading" className="d-title">
              {spellCount(skillCount)} skills and one command, from the idea to
              the release.
            </h1>
            <div className="skills-head-grid">
              <p className="t-lead">
                Each one keeps a single discipline that fast building tends to
                skip. Type its name in Claude Code. Claude can also start most of
                them when the work fits. The frame, feature-design and scaffold
                skills run only when you type them, and defining your brand voice
                stays your call.
              </p>
              <CommandField
                command={`npx skills@latest add ${REPO_SLUG}`}
                surface="skills-index"
              />
            </div>
          </div>
        </section>

        <section className="skills-list" aria-label="The skills, by stage">
          <div className="wrap home-stages-wrap">
            <StageRail taglines headingLevel={2} />
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
