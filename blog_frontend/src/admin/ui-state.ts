import { ref } from 'vue'

/** 编辑页是否有未保存修改，供后台布局在退出登录前提示。 */
export const adminHasUnsavedChanges = ref(false)
