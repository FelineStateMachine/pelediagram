export type Drawn = { ok: true; svg: string; type: string } | { ok: false; error: string }
export function draw(source: string): Drawn
