import { useLayoutEffect, useMemo, useRef } from "react";
import notes from "../../docs/release-notes.md?raw";
import { version as runningVersion } from "../../package.json";
import { goBack } from "./pageHistory";
import { readReleaseNotes, type Block, type Text } from "./releaseNotes";
import { TapButton } from "./TapButton";

/**
 * Which version is running, and what each version brought. Both are part of the build,
 * so they always belong to the code that is running, also offline.
 */
export function ReleaseNotesPage() {
  const releases = useMemo(() => readReleaseNotes(notes, runningVersion), []);
  const heading = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);

  return (
    <main className="release-notes">
      <h1 ref={heading} tabIndex={-1}>
        Release notes
      </h1>
      <p>You are using version {runningVersion}.</p>
      <div className="releases">
        {releases.map(({ version, blocks }) => (
          <section key={version} className="release">
            <h2>
              Version {version}{" "}
              {version === runningVersion && (
                <span className="running">In use</span>
              )}
            </h2>
            {blocks.map((block, index) => (
              <NotesBlock key={index} block={block} />
            ))}
          </section>
        ))}
      </div>

      <div className="panel-bottom">
        <div className="line equal">
          <TapButton onTap={goBack}>Back</TapButton>
        </div>
      </div>
    </main>
  );
}

function NotesBlock({ block }: { block: Block }) {
  if (block.type === "paragraph") {
    return (
      <p>
        <NotesText text={block.text} />
      </p>
    );
  }
  return (
    <ul>
      {block.items.map((item, index) => (
        <li key={index}>
          <NotesText text={item} />
        </li>
      ))}
    </ul>
  );
}

function NotesText({ text }: { text: Text }) {
  return text.map(({ words, bold }, index) =>
    bold ? <strong key={index}>{words}</strong> : words,
  );
}
