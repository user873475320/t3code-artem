import kurisu from "../../assets/worldline-kurisu.webp";

const STEINS_GATE = "1.048596";
const ALPHA = "0.571024";

export function WorldlineArtwork() {
  return (
    <div
      aria-hidden="true"
      className="aa-worldline-art pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      <img alt="" className="aa-worldline-portrait" draggable={false} src={kurisu} />
      <div className="aa-worldline-instrument" dir="ltr">
        <span className="aa-worldline-wordmark" lang="en" translate="no">
          {/* oxlint-disable-next-line t3code/no-untranslated-copy -- The title is part of the series artwork. */}
          {"Steins;Gate"}
        </span>
        <div className="aa-worldline-meter">
          {Array.from(STEINS_GATE, (digit, index) =>
            digit === "." ? (
              <span className="aa-worldline-decimal" key={digit} />
            ) : (
              <span className="aa-worldline-tube" key={digit}>
                <span className="aa-worldline-wire">{digit}</span>
                <span className="aa-worldline-wire">{ALPHA[index]}</span>
              </span>
            ),
          )}
        </div>
      </div>
    </div>
  );
}
