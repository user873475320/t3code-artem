import kurisu from "../../assets/worldline-kurisu.webp";

export function WorldlineArtwork() {
  return (
    <div
      aria-hidden="true"
      className="aa-worldline-art pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      <img alt="" className="aa-worldline-portrait" draggable={false} src={kurisu} />
    </div>
  );
}
