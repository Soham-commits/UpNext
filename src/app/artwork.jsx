import { ArrowUpRight } from "lucide-preact";

export function Artwork({ index, thumbnail }) {
  const tile = index - 10;
  const center = (n) => (-(n + 0.5) * 100) / 3 + "%";
  const style =
    tile >= 0
      ? {
          "--focus-x": center(tile % 3),
          "--focus": center(Math.floor(tile / 3)),
          "--crop": "458cqh",
          "--width": "305%",
        }
      : undefined;
  return (
    <span class={"card-photo photo-" + index} aria-hidden="true" style={style}>
      <img draggable={false} src={"/pictures/" + (tile >= 0 ? "work" : index) + ".webp"} alt="" />
      {!thumbnail && (
        <span class="inspect-arrow">
          <ArrowUpRight />
        </span>
      )}
    </span>
  );
}
// Search shortcuts are illustrated by profession, with no employer or offer.
export const roles = [
  "Software Engineer",
  "Marketing",
  "Finance",
  "Nurse",
  "Sales",
  "Civil Engineer",
  "Teacher",
  "Recruiter",
  "Design",
  "Manager",
  "Director",
];
const photos = [13, 11, 12, 17, 5, 6, 7, 8, 16, 15, 18];
export function RolePoster({ index }) {
  return (
    <span class={"role-poster poster-" + index} aria-hidden="true">
      <span class="poster-kicker">
        UpNext <ArrowUpRight />
      </span>
      <b>{roles[index]}</b>
      <Artwork index={photos[index]} thumbnail />
    </span>
  );
}
