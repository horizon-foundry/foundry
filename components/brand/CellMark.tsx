import {
  AMBER,
  buildCellMark,
  cellMarkShapes,
  cellMarkSize,
  usesCells,
} from "@/lib/cell-mark.mjs";
import { Mark } from "./Mark";

// The HF mark drawn in cells, at 64px of height and above; below that it is
// the drawn Mark, unchanged (lib/cell-mark.mjs owns the drawing and the floor,
// and usesCells() is the one place the floor is decided, so no caller can show
// a cell mark that is too small). A second rendering of the mark, never a new
// one. The body is Bone on a dark ground and Ink on a light one; the bar is the
// literal amber. Always decorative, like Mark: the name comes from the lockup
// or the link around it.
const GRID = buildCellMark();
const SHAPES = cellMarkShapes(GRID);
const SIZE = cellMarkSize(GRID);

export function CellMark({
  ground,
  height,
  className,
  style,
}: {
  ground: "dark" | "light";
  height: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  if (!usesCells(height)) {
    return (
      <Mark
        ground={ground}
        className={className}
        style={{ width: (height * 128) / 100, height, ...style }}
      />
    );
  }
  const body = ground === "dark" ? "var(--color-bone)" : "var(--color-ink)";
  return (
    <svg
      viewBox={`0 0 ${SIZE.width} ${SIZE.height}`}
      className={className}
      style={{ width: (height * SIZE.width) / SIZE.height, height, ...style }}
      aria-hidden="true"
      focusable="false"
    >
      {SHAPES.map((s, i) => {
        const fill = s.fill === "bar" ? AMBER : body;
        return s.kind === "rect" ? (
          <rect key={i} x={s.x} y={s.y} width={s.size} height={s.size} fill={fill} />
        ) : (
          <path key={i} d={s.d} fill={fill} />
        );
      })}
    </svg>
  );
}
