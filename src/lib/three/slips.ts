// What a kit says when a child's hand goes wrong in a step of their own: one short kind line that gives the
// reason, the first time it happens in the lesson, and after that only the shake. A kit names no lesson: the
// lesson hands it the ids of its lines, and the kit asks for one through `onWord`, as it does for a count word
// (heard, not shown).

/** The lines for a wrong move, by their voice ids. `drop[kind]`: a thing of that kind was let go on another
 *  kind's row. `twice`: a thing counted already was tapped again. `count[kind]`: while that kind was being
 *  counted, a thing in another row was tapped. `partner`: while the things with no partner were being counted, a
 *  thing with a partner was tapped. `find[name]`: the first wrong tap in finding a lit thing with a partner (the
 *  lesson says which line each find uses). `match`: while each thing on one tray was given a partner on the
 *  other, `first`: the first tray was tapped, `place`: an empty place with nothing across from it was tapped.
 *  `move`: while one thing was to be moved over to the first tray, `blue`: a thing of the first colour was
 *  tapped, `place`: the first tray's empty place was tapped, `full`: a thing was tapped to move over when the first
 *  tray was full. `back`: while things went from a tray one at a time, `stay`: a thing that stays was tapped,
 *  `gone`: a thing that has gone already was tapped; while the thing where a count back first went wrong was
 *  looked for among the things that went, `find`: a thing still on the tray was tapped. `off`: while a whole tray
 *  was to be sent off with one tap, `blue`: the tray that stays was tapped. `take`: while some things were to be
 *  sent from the first tray with one tap, the other tray was tapped: `small`, the first time in the lesson (it has
 *  too few); `again`, a shorter line for the first such tap on a later tray with no hint hand. `fill`: while the
 *  first tray's empty paper cases were to be filled, `other`: an empty case on the other tray was tapped, `bun`: a
 *  case that has a bun was tapped; `none`: a place with no case was tapped (in that job or in a find-it). */
export type Slips = { drop?: Record<string, string>; twice?: string; count?: Record<string, string>; partner?: string; find?: Record<string, string>; match?: { first?: string; place?: string }; move?: { blue?: string; place?: string; full?: string };
  back?: { stay?: string; gone?: string; find?: string }; off?: { blue?: string }; take?: { small?: string; again?: string };
  fill?: { other?: string; bun?: string; none?: string };
  /** `clock`: while one hand of a clock was to be dragged, the other hand was taken: `twelve`, the long hand was
   *  to go to the 12; `three`, the short hand to the 3; `six`, the long hand to the 6; `half`, the short hand
   *  halfway between two numbers */
  clock?: { twelve?: string; three?: string; six?: string; half?: string } };

/** every id in it, for the kit's `words` (the player keeps them on this computer with the lesson's lines) */
export const slipIds = (s: Slips): string[] => [...Object.values(s.drop ?? {}), ...(s.twice ? [s.twice] : []), ...Object.values(s.count ?? {}), ...(s.partner ? [s.partner] : []), ...Object.values(s.find ?? {}),
  ...Object.values(s.match ?? {}).filter((id): id is string => !!id), ...Object.values(s.move ?? {}).filter((id): id is string => !!id),
  ...Object.values(s.back ?? {}).filter((id): id is string => !!id), ...Object.values(s.off ?? {}).filter((id): id is string => !!id),
  ...Object.values(s.take ?? {}).filter((id): id is string => !!id), ...Object.values(s.fill ?? {}).filter((id): id is string => !!id),
  ...Object.values(s.clock ?? {}).filter((id): id is string => !!id)];

/** Hands each id on the first time it is asked for, and never again. */
export class OnceEach {
  private said = new Set<string>();
  constructor(private out: (id: string) => void) {}
  /** true when the line is said now (the first time) */
  say(id: string | undefined) {
    if (!id || this.said.has(id)) return false;
    this.said.add(id); this.out(id);
    return true;
  }
}
