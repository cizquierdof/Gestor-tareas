<template>
  <footer id="appFooter">
    <span>{{ stats.active }} activas · {{ stats.completed }} completadas · {{ stats.total }} total</span>
  </footer>
</template>

<script setup>
import { useTasksStore } from '@/modules/tasks/store/useTasks'
import { storeToRefs } from 'pinia'
const { stats } = storeToRefs(useTasksStore())
</script>
