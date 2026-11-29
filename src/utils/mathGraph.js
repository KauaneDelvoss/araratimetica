// Avaliador determinístico de funções matemáticas serializáveis (sem eval).
// Suporta tipos: 'linear' (a*x + b), 'quadratic' (a*x^2 + b*x + c), 'exponential' (a * base^x + b).

export function buildGraphEvaluator(graph) {
  if (!graph) return null;
  if (typeof graph.fn === 'function') return graph.fn;

  const a = Number(graph.a ?? 1);
  const b = Number(graph.b ?? 0);
  const c = Number(graph.c ?? 0);
  const base = Number(graph.base ?? 2);

  switch (graph.kind) {
    case 'linear':
      return (x) => a * x + b;
    case 'quadratic':
      return (x) => a * x * x + b * x + c;
    case 'exponential':
      return (x) => a * Math.pow(base, x) + b;
    default:
      return null;
  }
}

export function serializeGraph(graph) {
  if (!graph) return null;
  const clean = {
    kind: graph.kind || 'linear',
    a: Number(graph.a ?? 1),
    b: Number(graph.b ?? 0),
    c: Number(graph.c ?? 0),
    base: Number(graph.base ?? 2),
    xMin: Number(graph.xMin ?? -3),
    xMax: Number(graph.xMax ?? 3),
    yMin: Number(graph.yMin ?? -5),
    yMax: Number(graph.yMax ?? 5),
  };
  return clean;
}
