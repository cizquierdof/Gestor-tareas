<template>
  <Teleport to="body">
    <div :class="['notif', visible && 'show', type]">{{ message }}</div>
  </Teleport>
</template>

<script setup>
import { useNotification } from '@/shared/composables/useNotification'
const { message, type, visible } = useNotification()
</script>
