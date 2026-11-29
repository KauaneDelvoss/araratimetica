<script setup>
import { ref } from 'vue';
import QuestsTab from '../components/QuestsTab.vue';
import BadgesTab from '../components/BadgesTab.vue';

// Tela 2 (Missões) e Tela 3 (Emblemas), alternadas pelas abas no topo, como no wireframe.
defineProps({
  user: { type: Object, required: true },
  progress: { type: Object, required: true },
  badges: { type: Array, required: true },
  modules: { type: Array, default: () => [] },
});

const emit = defineEmits(['open-lesson']);

const tab = ref('missoes');
const tabs = [
  ['missoes', 'Missões'],
  ['emblemas', 'Emblemas'],
];
</script>

<template>
  <div class="screen">
    <div class="tabs-bar">
      <div class="tabs" role="tablist">
        <button
          v-for="[id, label] in tabs"
          :key="id"
          type="button"
          role="tab"
          :aria-selected="tab === id"
          class="tab"
          :class="{ 'is-active': tab === id }"
          @click="tab = id"
        >
          <span class="tab-text" :class="{ 'is-active': tab === id }">{{ label }}</span>
        </button>
      </div>
    </div>

    <div class="scroll-area">
      <div class="content">
        <QuestsTab
          v-if="tab === 'missoes'"
          :user="user"
          :progress="progress"
          :modules="modules"
          @open-lesson="emit('open-lesson', $event)"
        />
        <BadgesTab v-else :badges="badges" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.screen {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.tabs-bar {
  border-bottom: 2px solid var(--border);
  background: var(--card);
  flex-shrink: 0;
}

.tabs {
  max-width: 1120px;
  margin: 0 auto;
  display: flex;
}

.tab {
  flex: 1;
  display: flex;
  justify-content: center;
  padding: 14px 0;
  border-bottom: 3px solid transparent;
  margin-bottom: -2px;
}

.tab.is-active {
  border-color: var(--primary);
}

.tab-text {
  font-size: 16px;
  font-weight: 800;
  color: var(--muted);
}

.tab-text.is-active {
  color: var(--primary);
}

.scroll-area {
  flex: 1;
  overflow-y: auto;
}

.content {
  max-width: 1120px;
  margin: 0 auto;
  padding: 16px 16px 40px;
}

@media (min-width: 768px) {
  .tabs {
    padding: 0 28px;
    justify-content: flex-start;
    gap: 28px;
  }

  .tab {
    flex: initial;
    padding: 16px 8px;
  }

  .content {
    padding: 24px 28px 48px;
  }
}
</style>
