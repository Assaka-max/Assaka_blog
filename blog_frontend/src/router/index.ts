import { createRouter, createWebHistory, type RouteRecordRaw } from "vue-router";
import { ensureAdminSession } from "@/admin/session";

const routes: RouteRecordRaw[] = [
    {
      path: '/',
      name: 'home',
      component: () => import('../views/HomeView.vue')
    },
    {
      path: '/archive',
      name: 'archive',
      component: () => import('../views/ArchiveView.vue')
    },
    {
      path: '/tags',
      name: 'tags',
      component: () => import('../views/TagsView.vue')
    },
    {
      path: '/posts/:slug',
      name: 'post',
      component: () => import('../views/PostView.vue')
    },
    {
      path: '/tags/:slug',
      name: 'tagPost',
      component: () => import('../views/TagPostView.vue')
    },
    {
      path: '/pages/about',
      name: 'about',
      component: () => import('../views/AboutView.vue')
    },
    {
      path: '/admin/login',
      name: 'adminLogin',
      component: () => import('../views/admin/AdminLoginView.vue'),
      meta: { adminGuest: true }
    },
    {
      path: '/admin',
      component: () => import('../layouts/AdminLayout.vue'),
      meta: { requiresAdmin: true },
      children: [
        {
          path: '',
          name: 'adminPosts',
          component: () => import('../views/admin/AdminPostListView.vue')
        },
        {
          path: 'posts/new',
          name: 'adminPostNew',
          component: () => import('../views/admin/AdminPostEditView.vue')
        },
        {
          path: 'posts/:id',
          name: 'adminPostEdit',
          component: () => import('../views/admin/AdminPostEditView.vue')
        }
      ]
    }
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(_to, _from, savedPosition) {
    return savedPosition ?? { top: 0 }
  }
})

router.beforeEach(async (to) => {
  const requiresAdmin = to.matched.some((record) => record.meta.requiresAdmin)
  const isLoginPage = to.matched.some((record) => record.meta.adminGuest)

  if (requiresAdmin) {
    const user = await ensureAdminSession()
    if (!user) {
      return { name: 'adminLogin', query: { redirect: to.fullPath } }
    }
  }

  if (isLoginPage) {
    const user = await ensureAdminSession()
    if (user) return { name: 'adminPosts' }
  }
})

export default router
