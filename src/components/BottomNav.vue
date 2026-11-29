<script setup>
import { computed } from 'vue';
import AppIcon from './AppIcon.vue';
import { colors } from '../theme';

const props = defineProps({
  tab: { type: String, required: true },
  role: { type: String, default: 'aluno' },
});

const emit = defineEmits(['change']);

const items = computed(() => {
  if (props.role === 'professor') {
    return [
      { id: 'turmas', label: 'Turmas', icon: 'layers' },
      { id: 'duvidas', label: 'Dúvidas', icon: 'chatbubbles' },
      { id: 'painel', label: 'Painel', icon: 'bar-chart' },
      { id: 'perfil', label: 'Perfil', icon: 'person' },
    ];
  }
  if (props.role === 'monitor') {
    return [
      { id: 'duvidas', label: 'Dúvidas', icon: 'chatbubbles' },
      { id: 'painel', label: 'Painel', icon: 'bar-chart' },
      { id: 'trilha', label: 'Trilha', icon: 'map' },
      { id: 'perfil', label: 'Perfil', icon: 'person' },
    ];
  }
  return [
    { id: 'trilha', label: 'Trilha', icon: 'map' },
    { id: 'missoes', label: 'Missões', icon: 'flag' },
    { id: 'perfil', label: 'Perfil', icon: 'person' },
  ];
});

const roleLabel = computed(() => ({
  professor: 'Professor',
  monitor: 'Monitor',
  aluno: 'Aluno',
}[props.role] || 'Aluno'));
</script>

<template>
  <nav class="nav" aria-label="Navegação principal">
    <div class="sidebar-brand">
      <div class="brand-row">
        <span class="brand-mark">∑</span>
        <span class="brand-name">missões</span>
      </div>
      <span class="role-badge">{{ roleLabel }}</span>
    </div>

    <div class="nav-list">
      <button
        v-for="it in items"
        :key="it.id"
        type="button"
        role="tab"
        :aria-selected="tab === it.id"
        class="nav-item"
        :class="{ 'is-active': tab === it.id }"
        @click="emit('change', it.id)"
      >
        <AppIcon
          :name="tab === it.id ? it.icon : `${it.icon}-outline`"
          :size="24"
          :color="tab === it.id ? colors.accent : colors.muted"
        />
        <span class="nav-text" :style="{ color: tab === it.id ? colors.accent : colors.muted }">
          {{ it.label }}
        </span>
      </button>
    </div>
  </nav>
</template>

<style scoped>
.nav {
  order: 2;
  border-top: 2px solid var(--border);
  padding: 8px 12px;
  background: var(--card);
  flex-shrink: 0;
}

.sidebar-brand {
  display: none;
}

.nav-list {
  display: flex;
}

.nav-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 6px 0;
  border-radius: 14px;
  margin: 0 6px;
  transition: background-color 0.15s ease;
}

.nav-item:hover {
  background: var(--surface);
}

.nav-text {
  font-size: 11px;
  font-weight: 800;
  margin-top: 2px;
}

@media (min-width: 768px) {
  .nav {
    order: 1;
    width: 220px;
    border-top: none;
    border-right: 2px solid var(--border);
    padding: 20px 14px;
    display: flex;
    flex-direction: column;
    gap: 24px;
  }

  .sidebar-brand {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
    padding: 4px 12px;
    font-size: 22px;
    font-weight: 900;
    color: var(--text);
  }

  .brand-row {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .role-badge {
    font-size: 11px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    padding: 3px 8px;
    border-radius: 999px;
    background: var(--primary-light);
    color: var(--primary);
  }

  .brand-name {
    color: var(--accent);
  }

  .nav-list {
    flex-direction: column;
    gap: 6px;
  }

  .nav-item {
    flex: initial;
    flex-direction: row;
    justify-content: flex-start;
    gap: 14px;
    padding: 12px 14px;
    margin: 0;
    border: 2px solid transparent;
  }

  .nav-item.is-active {
    background: var(--accent-light);
    border-color: rgba(229, 57, 53, 0.25);
  }

  .nav-text {
    font-size: 15px;
    margin-top: 0;
  }
}

@media (min-width: 1100px) {
  .nav {
    width: 248px;
    padding: 24px 18px;
  }
}
</style>
