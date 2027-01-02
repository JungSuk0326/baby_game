/**
 * Hand-placed waypoint graph. Used by rival babies to find their way,
 * by the guide trail shown to the player, and to rank racers by distance left.
 */
export class Nav {
  constructor(world) {
    this.world = world;
    this.nodes = [];
    this.adj = [];
    this.byName = new Map();
    this.fields = new Map();
  }

  addNode(name, x, y, z, w = 0.22) {
    const id = this.nodes.length;
    this.nodes.push({ id, name, x, y, z, w });
    this.adj.push([]);
    this.byName.set(name, id);
    return id;
  }

  id(name) {
    const i = this.byName.get(name);
    if (i === undefined) throw new Error(`nav: unknown node "${name}"`);
    return i;
  }

  link(a, b) {
    const na = this.nodes[a];
    const nb = this.nodes[b];
    const d = Math.hypot(na.x - nb.x, na.y - nb.y, na.z - nb.z);
    this.adj[a].push({ to: b, d });
    this.adj[b].push({ to: a, d });
  }

  /** Distance-to-target for every node, plus the next hop. Cached. */
  field(target) {
    let f = this.fields.get(target);
    if (f) return f;
    const n = this.nodes.length;
    const dist = new Array(n).fill(Infinity);
    const next = new Array(n).fill(-1);
    const done = new Array(n).fill(false);
    dist[target] = 0;
    for (;;) {
      let u = -1;
      for (let i = 0; i < n; i++) if (!done[i] && (u < 0 || dist[i] < dist[u])) u = i;
      if (u < 0 || dist[u] === Infinity) break;
      done[u] = true;
      for (const e of this.adj[u]) {
        if (dist[u] + e.d < dist[e.to]) {
          dist[e.to] = dist[u] + e.d;
          next[e.to] = u;
        }
      }
    }
    f = { dist, next };
    this.fields.set(target, f);
    return f;
  }

  /** Best node to head for first: cheapest total route among nodes in plain sight. */
  entry(x, y, z, target) {
    const f = this.field(target);
    const cands = [];
    for (const n of this.nodes) {
      if (f.dist[n.id] === Infinity || Math.abs(n.y - y) > 3.2) continue;
      const d = Math.hypot(n.x - x, n.y - y, n.z - z);
      cands.push({ id: n.id, d, c: d + f.dist[n.id] });
    }
    cands.sort((a, b) => a.c - b.c);
    for (const c of cands) {
      const n = this.nodes[c.id];
      if (c.d < 0.3 || this.world.walkClear(x, y, z, n.x, n.y, n.z, 0.16)) return c;
    }
    // Nothing visible (wedged behind furniture?): fall back to the closest node on this floor.
    let best = null;
    for (const c of cands) {
      if (Math.abs(this.nodes[c.id].y - y) < 1 && (!best || c.d < best.d)) best = c;
    }
    return best || cands[0] || null;
  }

  pathFrom(x, y, z, target) {
    const e = this.entry(x, y, z, target);
    const path = [];
    if (!e) return path;
    const f = this.field(target);
    for (let i = e.id; i >= 0; i = f.next[i]) {
      path.push(this.nodes[i]);
      if (i === target) break;
    }
    return path;
  }

  distFrom(x, y, z, target) {
    const e = this.entry(x, y, z, target);
    return e ? e.c : 999;
  }
}
