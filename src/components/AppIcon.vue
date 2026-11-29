<script setup>
defineProps({
  name: { type: String, required: true },
  size: { type: [Number, String], default: 24 },
  color: { type: String, default: 'currentColor' },
});
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    class="app-icon"
    :style="{ color }"
  >
    <!-- calculator -->
    <template v-if="name === 'calculator'">
      <rect x="4" y="2" width="16" height="20" rx="3" fill="currentColor" />
      <rect x="7" y="5" width="10" height="4" rx="1" fill="#ffffff" />
      <circle cx="8.5" cy="12.5" r="1.1" fill="#ffffff" />
      <circle cx="12" cy="12.5" r="1.1" fill="#ffffff" />
      <circle cx="15.5" cy="12.5" r="1.1" fill="#ffffff" />
      <circle cx="8.5" cy="16" r="1.1" fill="#ffffff" />
      <circle cx="12" cy="16" r="1.1" fill="#ffffff" />
      <rect x="14.4" y="14.9" width="2.2" height="4.2" rx="1" fill="#ffffff" />
      <circle cx="8.5" cy="19" r="1.1" fill="#ffffff" />
      <circle cx="12" cy="19" r="1.1" fill="#ffffff" />
    </template>

    <!-- reorder-two -->
    <template v-else-if="name === 'reorder-two'">
      <path d="M5 9h14M5 15h14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" />
    </template>

    <!-- analytics -->
    <template v-else-if="name === 'analytics'">
      <path d="M4 16l5-5 4 3 7-7" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="4" cy="16" r="1.8" fill="currentColor" />
      <circle cx="9" cy="11" r="1.8" fill="currentColor" />
      <circle cx="13" cy="14" r="1.8" fill="currentColor" />
      <circle cx="20" cy="7" r="1.8" fill="currentColor" />
    </template>

    <!-- trending-up -->
    <template v-else-if="name === 'trending-up'">
      <path d="M3 17l6-6 4 4 8-8" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
      <path d="M15 7h6v6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
    </template>

    <!-- footsteps -->
    <template v-else-if="name === 'footsteps'">
      <ellipse cx="8.5" cy="8.5" rx="2.6" ry="4.4" transform="rotate(-10 8.5 8.5)" fill="currentColor" />
      <ellipse cx="9.2" cy="15.2" rx="1.8" ry="2.2" transform="rotate(-10 9.2 15.2)" fill="currentColor" />
      <ellipse cx="15.5" cy="11.5" rx="2.6" ry="4.4" transform="rotate(10 15.5 11.5)" fill="currentColor" />
      <ellipse cx="14.8" cy="18.2" rx="1.8" ry="2.2" transform="rotate(10 14.8 18.2)" fill="currentColor" />
    </template>

    <!-- checkmark-done -->
    <template v-else-if="name === 'checkmark-done'">
      <path d="M2.5 13l4 4L15 7.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
      <path d="M9.5 15l2 2L21 7.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
    </template>

    <!-- flash -->
    <template v-else-if="name === 'flash'">
      <path d="M13.5 2L5 13.5h6l-1 8.5L19 10.5h-6l.5-8.5z" fill="currentColor" />
    </template>

    <!-- chatbubbles -->
    <template v-else-if="name === 'chatbubbles'">
      <path d="M4 5.5A2.5 2.5 0 016.5 3h8A2.5 2.5 0 0117 5.5v5a2.5 2.5 0 01-2.5 2.5H9l-3.5 2.5V13H6.5A2.5 2.5 0 014 10.5v-5z" fill="currentColor" />
      <path d="M18.5 9.5V12A3.5 3.5 0 0115 15.5H10.5v1A2.5 2.5 0 0013 19h4.5l3 2v-2.2A2.5 2.5 0 0021.5 16.5v-4.5a2.5 2.5 0 00-3-2.5z" fill="currentColor" opacity="0.85" />
    </template>

    <!-- book -->
    <template v-else-if="name === 'book'">
      <path d="M4 5.5C4 4.1 5.1 3 6.5 3H11v17H6.5A2.5 2.5 0 004 22V5.5z" fill="currentColor" />
      <path d="M20 5.5C20 4.1 18.9 3 17.5 3H13v17h4.5a2.5 2.5 0 012.5 2V5.5z" fill="currentColor" />
    </template>

    <!-- checkmark-circle -->
    <template v-else-if="name === 'checkmark-circle'">
      <circle cx="12" cy="12" r="10" fill="currentColor" />
      <path d="M7.5 12.5l3 3 6-6.5" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" />
    </template>

    <!-- map -->
    <template v-else-if="name === 'map'">
      <path d="M3 6l6-2.5L15 6l6-2.5v14.5L15 20.5 9 18l-6 2.5V6z" fill="currentColor" />
      <path d="M9 3.5v14.5M15 6v14.5" stroke="#ffffff" stroke-width="1.5" opacity="0.6" />
    </template>

    <!-- map-outline -->
    <template v-else-if="name === 'map-outline'">
      <path d="M3 6l6-2.5L15 6l6-2.5v14.5L15 20.5 9 18l-6 2.5V6z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
      <path d="M9 3.5v14.5M15 6v14.5" stroke="currentColor" stroke-width="1.8" />
    </template>

    <!-- flag -->
    <template v-else-if="name === 'flag'">
      <path d="M5 3v18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
      <path d="M5 4h11l-2 4.5L16 13H5V4z" fill="currentColor" />
    </template>

    <!-- flag-outline -->
    <template v-else-if="name === 'flag-outline'">
      <path d="M5 3v18" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
      <path d="M5 4h12l-2.2 4.5L17 13H5" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
    </template>

    <!-- person -->
    <template v-else-if="name === 'person'">
      <circle cx="12" cy="7.5" r="4" fill="currentColor" />
      <path d="M4.5 20a7.5 7.5 0 0115 0v1h-15v-1z" fill="currentColor" />
    </template>

    <!-- person-outline -->
    <template v-else-if="name === 'person-outline'">
      <circle cx="12" cy="7.5" r="3.7" stroke="currentColor" stroke-width="2" />
      <path d="M4.5 20.5a7.5 7.5 0 0115 0" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    </template>

    <!-- lock-closed -->
    <template v-else-if="name === 'lock-closed'">
      <path d="M7.5 10V7.5a4.5 4.5 0 019 0V10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
      <rect x="5" y="10" width="14" height="11" rx="3" fill="currentColor" />
    </template>

    <!-- flame -->
    <template v-else-if="name === 'flame'">
      <path d="M12.5 2.5c.8 3.2-1.2 4.8-2.4 6.2-1 1.2-.8 2.6.2 3.3.2-1.2 1.2-2.2 2.4-2.8 2.8 1.5 4.8 4 4.8 7a5.5 5.5 0 01-11 0c0-3.2 2-6 4-8.4.8-.9 1.6-2.4 2-5.3z" fill="currentColor" />
    </template>

    <!-- ribbon -->
    <template v-else-if="name === 'ribbon'">
      <circle cx="12" cy="9.5" r="6" fill="currentColor" />
      <path d="M9 14.5L7.5 21.5l4.5-2 4.5 2-1.5-7" fill="currentColor" />
    </template>

    <!-- close -->
    <template v-else-if="name === 'close'">
      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
    </template>

    <!-- checkmark -->
    <template v-else-if="name === 'checkmark'">
      <path d="M5 12.5l4.5 4.5L19 7" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />
    </template>

    <!-- star -->
    <template v-else-if="name === 'star'">
      <path d="M12 2.8l2.8 5.7 6.3.9-4.5 4.4 1.1 6.2L12 17l-5.7 3 1.1-6.2-4.5-4.4 6.3-.9L12 2.8z" fill="currentColor" />
    </template>

    <!-- trophy -->
    <template v-else-if="name === 'trophy'">
      <path d="M7 4h10v5a5 5 0 01-10 0V4z" fill="currentColor" />
      <path d="M7 5.5H4.5A1.5 1.5 0 003 7v1.5A3.5 3.5 0 006.5 12H7M17 5.5h2.5A1.5 1.5 0 0121 7v1.5a3.5 3.5 0 01-3.5 3.5H17" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
      <path d="M12 14v4M8.5 20h7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
    </template>

    <!-- play -->
    <template v-else-if="name === 'play'">
      <path d="M7 5.2v13.6c0 .8.9 1.3 1.6.9l10.6-6.8a1 1 0 000-1.8L8.6 4.3A1 1 0 007 5.2z" fill="currentColor" />
    </template>

    <!-- chevron-forward -->
    <template v-else-if="name === 'chevron-forward'">
      <path d="M9 6l6 6-6 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
    </template>

    <!-- help-buoy -->
    <template v-else-if="name === 'help-buoy'">
      <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2.4" />
      <circle cx="12" cy="12" r="3.5" stroke="currentColor" stroke-width="2" />
      <path d="M12 3v5.5M12 15.5V21M3 12h5.5M15.5 12H21" stroke="currentColor" stroke-width="2.2" />
    </template>

    <!-- time-outline -->
    <template v-else-if="name === 'time-outline'">
      <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2" />
      <path d="M12 7v5l3.5 2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
    </template>

    <!-- log-out-outline -->
    <template v-else-if="name === 'log-out-outline'">
      <path d="M10 4H6a2 2 0 00-2 2v12a2 2 0 002 2h4" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
      <path d="M15 8l4 4-4 4M9 12h10" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
    </template>

    <!-- school -->
    <template v-else-if="name === 'school'">
      <path d="M12 4L2 9l10 5 10-5-10-5z" fill="currentColor" />
      <path d="M6 12.2v4.3c0 1.4 2.7 2.8 6 2.8s6-1.4 6-2.8v-4.3l-6 3-6-3z" fill="currentColor" />
      <path d="M21 10v6" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    </template>

    <!-- chatbubbles-outline -->
    <template v-else-if="name === 'chatbubbles-outline'">
      <path d="M4.5 6A2.5 2.5 0 017 3.5h8A2.5 2.5 0 0117.5 6v4.5A2.5 2.5 0 0115 13H9.2L5.5 15.5V13H7A2.5 2.5 0 014.5 10.5V6z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
      <path d="M17.5 9.5H19a2 2 0 012 2V16a2 2 0 01-2 2h-1.5v2l-3-2H11a2 2 0 01-2-2v-1" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
    </template>

    <!-- bar-chart -->
    <template v-else-if="name === 'bar-chart'">
      <rect x="4" y="12" width="4" height="8" rx="1.2" fill="currentColor" />
      <rect x="10" y="7" width="4" height="13" rx="1.2" fill="currentColor" />
      <rect x="16" y="4" width="4" height="16" rx="1.2" fill="currentColor" />
    </template>

    <!-- bar-chart-outline -->
    <template v-else-if="name === 'bar-chart-outline'">
      <rect x="4" y="12" width="4" height="8" rx="1.2" stroke="currentColor" stroke-width="2" />
      <rect x="10" y="7" width="4" height="13" rx="1.2" stroke="currentColor" stroke-width="2" />
      <rect x="16" y="4" width="4" height="16" rx="1.2" stroke="currentColor" stroke-width="2" />
    </template>

    <!-- layers -->
    <template v-else-if="name === 'layers'">
      <path d="M12 3l9 4.5-9 4.5-9-4.5L12 3z" fill="currentColor" />
      <path d="M3 12l9 4.5 9-4.5M3 16.5L12 21l9-4.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
    </template>

    <!-- layers-outline -->
    <template v-else-if="name === 'layers-outline'">
      <path d="M12 3l9 4.5-9 4.5-9-4.5L12 3z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
      <path d="M3 12l9 4.5 9-4.5M3 16.5L12 21l9-4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
    </template>

    <!-- alert-circle -->
    <template v-else-if="name === 'alert-circle'">
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" stroke-width="2" />
      <path d="M12 7.5v5.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
      <circle cx="12" cy="16.2" r="1.2" fill="currentColor" />
    </template>

    <!-- refresh -->
    <template v-else-if="name === 'refresh'">
      <path d="M20 11a8 8 0 00-14.3-4.7M4 4v4h4M4 13a8 8 0 0014.3 4.7M20 20v-4h-4" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" />
    </template>
  </svg>
</template>

<style scoped>
.app-icon {
  display: inline-block;
  flex-shrink: 0;
}
</style>
