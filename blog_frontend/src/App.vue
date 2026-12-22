<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useRoute } from 'vue-router';
  import Layout from './components/Layout.vue';
  import NavBar from './components/NavBar.vue';

  const isSidebarOpen = ref(false)
  const route = useRoute()
  // 管理后台使用独立的布局，不显示前台导航栏和侧边栏
  const isAdminArea = computed(() => route.path === '/admin' || route.path.startsWith('/admin/'))
</script>

<template>
  <template v-if="isAdminArea">
    <router-view></router-view>
  </template>
  <template v-else>
    <NavBar @toggle-sidebar="isSidebarOpen = !isSidebarOpen"></NavBar>
    <Layout :is-sidebar-open="isSidebarOpen" @close-sidebar="isSidebarOpen = false"></Layout>
  </template>
</template>


<style scoped>
</style>
<style>
body, html {
  margin: 0;
  padding: 0;
  scrollbar-gutter: stable;
  background-color: var(--bg-color);
  color: var(--text-color);
  transition: background-color 0.2s ease, color 0.2s ease;
}
</style>
