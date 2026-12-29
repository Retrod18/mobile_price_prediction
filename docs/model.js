/* The gradient boosting model from train.py: a base price plus 100 small trees. */
export function makeModel(M) {
  const inputs = (p) => [...M.specs.map((s) => p[s]), ...M.brands.map((b) => (b === p.brand ? 1 : 0))].map(Math.fround);
  return (p) => {
    const x = inputs(p);
    return M.trees.reduce((sum, t) => {
      let n = 0;
      while (t.l[n] !== -1) n = x[t.f[n]] <= t.t[n] ? t.l[n] : t.r[n];
      return sum + M.rate * t.v[n];
    }, M.base);
  };
}
