// What a kit says when a child's hand goes wrong in a step of their own: one short kind line that gives the
// reason, the first time it happens in the lesson, and after that only the shake. A kit names no lesson: the
// lesson hands it the ids of its lines, and the kit asks for one through `onWord`, as it does for a count word
// (heard, not shown).

/** The lines for a wrong move, by their voice ids. `drop[kind]`: a thing of that kind was let go on another
 *  kind's row. `twice`: a thing counted already was tapped again. `count[kind]`: while that kind was being
 *  counted, a thing in another row was tapped. `partner`: while the things with no partner were being counted, a
 *  thing with a partner was tapped. `find[name]`: the first wrong tap in finding a lit thing with a partner (the
 *  lesson says which line each find uses). */
export type Slips = { drop?: Record<string, string>; twice?: string; count?: Record<string, string>; partner?: string; find?: Record<string, string> };

/** every id in it, for the kit's `words` (the player keeps them on this computer with the lesson's lines) */
export const slipIds = (s: Slips): string[] => [...Object.values(s.drop ?? {}), ...(s.twice ? [s.twice] : []), ...Object.values(s.count ?? {}), ...(s.partner ? [s.partner] : []), ...Object.values(s.find ?? {})];

/** Hands each id on the first time it is asked for, and never again. */
export class OnceEach {
  private said = new Set<string>();
  constructor(private out: (id: string) => void) {}
  say(id: string | undefined) {
    if (!id || this.said.has(id)) return;
    this.said.add(id); this.out(id);
  }
}
