import { ref } from 'vue'

const message = ref('')
const type = ref('')
const visible = ref(false)
let timer = null

export function useNotification() {
  function notify(msg, t = '') {
    if (timer) clearTimeout(timer)
    message.value = msg
    type.value = t
    visible.value = true
    timer = setTimeout(() => { visible.value = false }, 3500)
  }

  return { message, type, visible, notify }
}
