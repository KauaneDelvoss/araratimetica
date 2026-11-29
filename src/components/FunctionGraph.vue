<script setup>
import { computed } from 'vue';
import { colors } from '../theme';
import { buildGraphEvaluator } from '../utils/mathGraph';

const props = defineProps({
  fn: { type: Function, default: null },
  kind: { type: String, default: '' },
  a: { type: Number, default: 1 },
  b: { type: Number, default: 0 },
  c: { type: Number, default: 0 },
  base: { type: Number, default: 2 },
  xMin: { type: Number, default: -3 },
  xMax: { type: Number, default: 3 },
  yMin: { type: Number, default: -5 },
  yMax: { type: Number, default: 5 },
  width: { type: Number, default: 260 },
  height: { type: Number, default: 200 },
});

const evaluator = computed(() => buildGraphEvaluator(props));

const px = (x) => ((x - props.xMin) / (props.xMax - props.xMin)) * props.width;
const py = (y) => props.height - ((y - props.yMin) / (props.yMax - props.yMin)) * props.height;

const xs = computed(() => {
  const arr = [];
  for (let x = Math.ceil(props.xMin); x <= props.xMax; x++) arr.push(x);
  return arr;
});

const ys = computed(() => {
  const arr = [];
  for (let y = Math.ceil(props.yMin); y <= props.yMax; y++) arr.push(y);
  return arr;
});

const segments = computed(() => {
  if (!evaluator.value) return [];
  const list = [];
  let current = [];
  for (let x = props.xMin; x <= props.xMax + 0.001; x += 0.03) {
    const y = evaluator.value(x);
    if (Number.isFinite(y) && y >= props.yMin && y <= props.yMax) {
      current.push(`${px(x).toFixed(1)},${py(y).toFixed(1)}`);
    } else if (current.length > 0) {
      if (current.length > 1) list.push(current.join(' '));
      current = [];
    }
  }
  if (current.length > 1) list.push(current.join(' '));
  return list;
});
</script>

<template>
  <div class="graph-wrap">
    <svg
      :width="width"
      :height="height"
      :viewBox="`0 0 ${width} ${height}`"
      class="graph"
      role="img"
      aria-label="Gráfico da função"
    >
      <line
        v-for="x in xs"
        :key="'gx' + x"
        :x1="px(x)"
        :y1="0"
        :x2="px(x)"
        :y2="height"
        :stroke="x === 0 ? '#8A94A6' : '#EEF1F5'"
        :stroke-width="x === 0 ? 2 : 1"
      />
      <line
        v-for="y in ys"
        :key="'gy' + y"
        :x1="0"
        :y1="py(y)"
        :x2="width"
        :y2="py(y)"
        :stroke="y === 0 ? '#8A94A6' : '#EEF1F5'"
        :stroke-width="y === 0 ? 2 : 1"
      />
      <text
        v-for="x in xs.filter((v) => v !== 0)"
        :key="'lx' + x"
        :x="px(x)"
        :y="Math.min(Math.max(py(0) + 12, 10), height - 4)"
        text-anchor="middle"
        font-size="10"
        :fill="colors.muted"
      >
        {{ x }}
      </text>
      <text
        v-for="y in ys.filter((v) => v !== 0)"
        :key="'ly' + y"
        :x="px(0) + 4"
        :y="py(y) + 3"
        font-size="10"
        :fill="colors.muted"
      >
        {{ y }}
      </text>
      <polyline
        v-for="(pts, idx) in segments"
        :key="'seg' + idx"
        :points="pts"
        fill="none"
        :stroke="colors.accent"
        stroke-width="3"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  </div>
</template>

<style scoped>
.graph-wrap {
  display: flex;
  justify-content: center;
  margin: 16px 0;
}

.graph {
  background: #ffffff;
  border-radius: 12px;
  border: 1px solid var(--border);
  display: block;
}
</style>
