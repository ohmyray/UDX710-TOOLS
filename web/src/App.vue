<script setup>
import { isLoggedIn, authGetStatus, clearAuthToken, authLogin, getSecurityStatus } from './composables/useApi'
import { useToast } from './composables/useToast'

// i18n
const { t } = useI18n()
const { success, error: showError } = useToast()

// 登录状态
const isAuthenticated = ref(false)
const authChecking = ref(true)
const showLoginModal = ref(false)

// 密保状态
const securitySet = ref(false)
const securityChecking = ref(true)

// 登录表单
const loginPassword = ref('')
const rememberPassword = ref(false)
const loggingIn = ref(false)
const showPassword = ref(false)
const showForgotModal = ref(false)

// 检查登录状态
async function checkAuthStatus() {
  authChecking.value = true
  try {
    // 先检查本地是否有token
    if (!isLoggedIn()) {
      isAuthenticated.value = false
      showLoginModal.value = true
      // 检查是否有保存的密码
      const savedPassword = localStorage.getItem('saved_password')
      if (savedPassword) {
        loginPassword.value = savedPassword
        rememberPassword.value = true
      }
      return
    }
    // 验证token是否有效
    const status = await authGetStatus()
    isAuthenticated.value = status.logged_in === true
    if (!isAuthenticated.value) {
      clearAuthToken()
      showLoginModal.value = true
      // 检查是否有保存的密码
      const savedPassword = localStorage.getItem('saved_password')
      if (savedPassword) {
        loginPassword.value = savedPassword
        rememberPassword.value = true
      }
    } else {
      // 登录成功后检查密保状态
      await checkSecurityStatus()
    }
  } catch (err) {
    console.error('Auth check error:', err)
    isAuthenticated.value = false
    clearAuthToken()
    showLoginModal.value = true
  } finally {
    authChecking.value = false
  }
}

// 检查密保状态
async function checkSecurityStatus() {
  securityChecking.value = true
  try {
    const res = await getSecurityStatus()
    securitySet.value = res.status === 'ok' && res.data?.is_set === true
  } catch (e) {
    console.error('Security check error:', e)
    securitySet.value = false
  } finally {
    securityChecking.value = false
  }
}

// 密保设置完成处理
function handleSecuritySetup() {
  securitySet.value = true
  success(t('security.setupSuccess'))
  fetchSystemInfo()
  startRefreshInterval()
}

// 处理登录
async function handleLogin() {
  if (!loginPassword.value) {
    showError(t('auth.enterPassword'))
    return
  }
  
  loggingIn.value = true
  try {
    const result = await authLogin(loginPassword.value)
    if (result.ok && result.data.token) {
      isAuthenticated.value = true
      showLoginModal.value = false
      success(t('auth.loginSuccess'))
      
      // 处理记住密码
      if (rememberPassword.value) {
        localStorage.setItem('saved_password', loginPassword.value)
      } else {
        localStorage.removeItem('saved_password')
      }
      
      // 登录成功后检查密保状态
      await checkSecurityStatus()
      if (securitySet.value) {
        fetchSystemInfo()
        startRefreshInterval()
      }
    } else {
      showError(result.data?.error || t('auth.wrongPassword'))
    }
  } catch (err) {
    showError(t('auth.loginFailed') + ': ' + err.message)
  } finally {
    loggingIn.value = false
  }
}

// 登录成功处理（兼容旧接口）
async function handleLoginSuccess() {
  isAuthenticated.value = true
  showLoginModal.value = false
  // 登录成功后检查密保状态
  await checkSecurityStatus()
  if (securitySet.value) {
    fetchSystemInfo()
    startRefreshInterval()
  }
}

// 登出处理
function handleLogout() {
  clearAuthToken()
  localStorage.removeItem('saved_password')
  isAuthenticated.value = false
  showLoginModal.value = true
  loginPassword.value = ''
  rememberPassword.value = false
  stopRefreshInterval()
}

// 密码重置成功处理
function handlePasswordResetSuccess() {
  showForgotModal.value = false
  showLoginModal.value = true
  loginPassword.value = 'admin'
}

// 跳转到更新页面
function handleGoUpdate() {
  activeMenu.value = 'update'
}

// 监听401事件
function handleAuthRequired() {
  isAuthenticated.value = false
  showLoginModal.value = true
}

// 当前激活的菜单
const activeMenu = ref('monitor')
const pageComponents = {
  monitor: defineAsyncComponent(() => import('./components/SystemMonitor.vue')),
  network: defineAsyncComponent(() => import('./components/NetworkManager.vue')),
  netif: defineAsyncComponent(() => import('./components/NetworkInterface.vue')),
  apn: defineAsyncComponent(() => import('./components/ApnConfig.vue')),
  advanced: defineAsyncComponent(() => import('./components/AdvancedNetwork.vue')),
  sms: defineAsyncComponent(() => import('./components/SmsManager.vue')),
  traffic: defineAsyncComponent(() => import('./components/TrafficStats.vue')),
  battery: defineAsyncComponent(() => import('./components/BatteryManager.vue')),
  rathole: defineAsyncComponent(() => import('./components/RatholeManager.vue')),
  ipv6proxy: defineAsyncComponent(() => import('./components/IPv6Proxy.vue')),
  update: defineAsyncComponent(() => import('./components/SystemUpdate.vue')),
  at: defineAsyncComponent(() => import('./components/ATDebug.vue')),
  terminal: defineAsyncComponent(() => import('./components/WebTerminal.vue')),
  usb: defineAsyncComponent(() => import('./components/UsbMode.vue')),
  plugins: defineAsyncComponent(() => import('./components/PluginStore.vue')),
  process: defineAsyncComponent(() => import('./components/Processes.vue')),
  firewall: defineAsyncComponent(() => import('./components/Firewall.vue')),
  disk: defineAsyncComponent(() => import('./components/DiskSpace.vue')),
  settings: defineAsyncComponent(() => import('./components/SystemSettings.vue'))
}
const currentPageComponent = computed(() => pageComponents[activeMenu.value])
const sidebarCollapsed = ref(false)

// 移动端适配
const isMobile = ref(false)
const sidebarOpen = ref(false)

// 主题模式：true=深色(深夜模式), false=浅色(白天模式)
const isDark = ref(true)

// 初始化主题
function initTheme() {
  const saved = localStorage.getItem('theme')
  if (saved) {
    isDark.value = saved === 'dark'
  } else {
    // 默认深色模式（深夜模式）
    isDark.value = true
  }
  applyTheme()
}

// 应用主题到DOM
function applyTheme() {
  if (isDark.value) {
    document.documentElement.classList.add('dark')
  } else {
    document.documentElement.classList.remove('dark')
  }
}

// 切换主题
function toggleTheme() {
  isDark.value = !isDark.value
  localStorage.setItem('theme', isDark.value ? 'dark' : 'light')
  applyTheme()
}

// 提供主题状态给子组件
provide('isDark', isDark)

function checkMobile() {
  isMobile.value = window.innerWidth < 768
  if (isMobile.value) {
    sidebarCollapsed.value = true
    sidebarOpen.value = false
  }
}

// 滚动穿透处理
function lockBodyScroll(lock) {
  if (lock) {
    document.body.classList.add('body-lock')
  } else {
    document.body.classList.remove('body-lock')
  }
}

function toggleSidebar() {
  if (isMobile.value) {
    sidebarOpen.value = !sidebarOpen.value
    lockBodyScroll(sidebarOpen.value)
  } else {
    sidebarCollapsed.value = !sidebarCollapsed.value
  }
}

function handleMenuClick(menuId) {
  activeMenu.value = menuId
  if (isMobile.value) {
    sidebarOpen.value = false
    lockBodyScroll(false)
  }
}
provide('navigate', handleMenuClick)

// 系统信息数据
const systemInfo = ref({})
const loading = ref(false)
const lastUpdate = ref('')

provide('systemInfo', systemInfo)
provide('loading', loading)

// 菜单配置 - 使用i18n key
const menuItems = [
  { id: 'monitor', labelKey: 'menu.monitor', icon: 'fa-tachometer-alt', color: 'from-blue-500 to-cyan-400' },
  { id: 'network', labelKey: 'menu.network', icon: 'fa-network-wired', color: 'from-purple-500 to-pink-400' },
  { id: 'netif', labelKey: 'menu.netif', icon: 'fa-ethernet', color: 'from-teal-500 to-cyan-400' },
  { id: 'apn', labelKey: 'menu.apn', icon: 'fa-globe', color: 'from-teal-500 to-cyan-400' },
  { id: 'advanced', labelKey: 'menu.advanced', icon: 'fa-tower-cell', color: 'from-cyan-500 to-blue-500' },
  { id: 'sms', labelKey: 'menu.sms', icon: 'fa-envelope', color: 'from-emerald-500 to-teal-400' },
  { id: 'traffic', labelKey: 'menu.traffic', icon: 'fa-chart-area', color: 'from-green-500 to-emerald-400' },
  { id: 'battery', labelKey: 'menu.battery', icon: 'fa-battery-half', color: 'from-yellow-500 to-amber-400' },
  { id: 'rathole', labelKey: 'menu.rathole', icon: 'fa-shield-alt', color: 'from-indigo-500 to-violet-400' },
  { id: 'ipv6proxy', labelKey: 'menu.ipv6proxy', icon: 'fa-network-wired', color: 'from-cyan-500 to-blue-400' },
  { id: 'update', labelKey: 'menu.update', icon: 'fa-cloud-download-alt', color: 'from-violet-500 to-purple-400' },
  { id: 'at', labelKey: 'menu.at', icon: 'fa-terminal', color: 'from-cyan-500 to-teal-400' },
  { id: 'terminal', labelKey: 'menu.terminal', icon: 'fa-desktop', color: 'from-slate-500 to-gray-400' },
  { id: 'usb', labelKey: 'menu.usb', icon: ['fab', 'usb'], color: 'from-purple-500 to-pink-400' },
  { id: 'plugins', labelKey: 'menu.plugins', icon: 'fa-puzzle-piece', color: 'from-violet-500 to-purple-400' },
  { id: 'process', labelKey: 'menu.process', icon: 'fa-list', color: 'from-indigo-500 to-violet-400' },
  { id: 'firewall', labelKey: 'menu.firewall', icon: 'fa-shield-halved', color: 'from-cyan-500 to-blue-500' },
  { id: 'disk', labelKey: 'menu.disk', icon: 'fa-database', color: 'from-blue-500 to-cyan-400' },
  { id: 'settings', labelKey: 'menu.settings', icon: 'fa-sliders-h', color: 'from-orange-500 to-amber-400' }
]

const menuMap = Object.fromEntries(menuItems.map(item => [item.id, item]))
const menuGroups = [
  { label: '概览', ids: ['monitor', 'traffic'] },
  { label: '连接', ids: ['network', 'netif', 'apn', 'advanced', 'sms', 'battery'] },
  { label: '工具', ids: ['rathole', 'ipv6proxy', 'update', 'at', 'terminal', 'usb', 'plugins'] },
  { label: '系统', ids: ['process', 'firewall', 'disk', 'settings'] }
]
const groupedMenus = menuGroups.map(group => ({
  label: group.label,
  items: group.ids.map(id => menuMap[id])
}))
const bottomMenus = ['monitor', 'network', 'traffic', 'plugins', 'settings'].map(id => menuMap[id])

// 获取系统信息
async function fetchSystemInfo(showLoading = false) {
  if (!isAuthenticated.value) return
  if (showLoading) loading.value = true
  try {
    const token = localStorage.getItem('auth_token')
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {}
    // 30s 超时，防止设备无响应时轮询永久 pending
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 30000)
    let response
    try {
      response = await fetch('/api/info', { headers, signal: controller.signal })
    } finally {
      clearTimeout(timeoutId)
    }
    if (!response.ok) {
      if (response.status === 401) {
        // Token失效，触发重新登录
        isAuthenticated.value = false
        localStorage.removeItem('auth_token')
        return
      }
      throw new Error('获取失败')
    }
    systemInfo.value = await response.json()
    lastUpdate.value = new Date().toLocaleTimeString()
  } catch (error) {
    /* 自动轮询失败静默，手动刷新失败仍由 loading 状态结束体现 */
  } finally {
    if (showLoading) loading.value = false
  }
}

// 提供登出函数给子组件
provide('handleLogout', handleLogout)

let refreshInterval = null

function startRefreshInterval() {
  if (refreshInterval) return
  refreshInterval = setInterval(fetchSystemInfo, 30000)
}

function stopRefreshInterval() {
  if (refreshInterval) {
    clearInterval(refreshInterval)
    refreshInterval = null
  }
}

onMounted(async () => {
  // 移动端检测
  checkMobile()
  window.addEventListener('resize', checkMobile)
  // 初始化主题
  initTheme()
  // 监听401事件
  window.addEventListener('auth-required', handleAuthRequired)
  
  // 检查登录状态
  await checkAuthStatus()
  
  // 如果已登录且密保已设置，开始获取系统信息
  if (isAuthenticated.value && securitySet.value) {
    fetchSystemInfo()
    startRefreshInterval()
  }
})
onUnmounted(() => {
  stopRefreshInterval()
  window.removeEventListener('resize', checkMobile)
  window.removeEventListener('auth-required', handleAuthRequired)
})
</script>

<template>
  <div v-if="authChecking" class="ui-boot">
    <div class="ui-boot-logo"><font-awesome-icon icon="wifi" /></div>
    <div class="ui-boot-title">5G-MIFI</div>
    <div class="ui-boot-sub">{{ t('common.loading') }}</div>
  </div>

  <div v-else class="ui-workspace">
    
    <Transition name="modal-backdrop">
      <div v-if="showLoginModal" class="ui-login-overlay">
        <Transition name="modal-content" appear>
          <div class="ui-login-card">
            <section class="ui-login-brand">
              <div class="ui-login-mark"><font-awesome-icon icon="wifi" /></div>
              <h1>5G-MIFI</h1>
              <p>{{ t('header.subtitle') }}</p>
              <ul class="ui-login-features">
                <li><font-awesome-icon icon="gauge-high" /> 实时设备监控</li>
                <li><font-awesome-icon icon="network-wired" /> 多网络管理</li>
                <li><font-awesome-icon icon="puzzle-piece" /> 插件扩展能力</li>
              </ul>
            </section>
            <section class="ui-login-form">
              <h2>{{ t('auth.welcomeBack') }}</h2>
              <p>{{ t('auth.loginToContinue') }}</p>
              <form @submit.prevent="handleLogin">
                <label class="ui-field-label">{{ t('auth.password') }}</label>
                <div class="ui-password-field">
                  <font-awesome-icon icon="lock" />
                  <input
                    :type="showPassword ? 'text' : 'password'"
                    v-model="loginPassword"
                    :placeholder="t('auth.enterPassword')"
                    autofocus
                  >
                  <button
                    type="button"
                    :aria-label="showPassword ? '隐藏密码' : '显示密码'"
                    @click.stop.prevent="showPassword = !showPassword"
                  >
                    <font-awesome-icon :icon="showPassword ? 'eye-slash' : 'eye'" />
                  </button>
                </div>
                <label class="ui-check-row">
                  <input type="checkbox" v-model="rememberPassword">
                  <span>{{ t('auth.rememberPassword') }}</span>
                </label>
                <button
                  type="submit"
                  class="ui-primary-btn"
                  :disabled="loggingIn || !loginPassword"
                >
                  <font-awesome-icon
                    :icon="loggingIn ? 'spinner' : 'sign-in-alt'"
                    :spin="loggingIn"
                  />
                  {{ loggingIn ? t('auth.loggingIn') : t('auth.login') }}
                </button>
              </form>
              <button
                type="button"
                class="ui-text-btn"
                @click="showLoginModal = false; showForgotModal = true"
              >
                {{ t('auth.forgotPassword') }}
              </button>
            </section>
          </div>
        </Transition>
      </div>
    </Transition>
    
    <!-- 忘记密码弹窗 -->
    <ForgotPasswordModal 
      v-if="showForgotModal" 
      @close="showForgotModal = false; showLoginModal = true"
      @reset-success="handlePasswordResetSuccess"
    />
    
    <Transition name="fade">
      <div v-if="isMobile && sidebarOpen" class="ui-drawer-backdrop" @click="toggleSidebar" />
    </Transition>

    <aside
      class="ui-sidebar"
      :class="{
        'is-collapsed': sidebarCollapsed && !isMobile,
        'is-mobile': isMobile,
        'is-open': sidebarOpen
      }"
    >
      <div class="ui-brand">
        <div class="ui-brand-mark"><font-awesome-icon icon="wifi" /></div>
        <div v-show="!sidebarCollapsed || isMobile" class="ui-brand-text">
          <strong>5G-MIFI</strong>
          <span>管理中心</span>
        </div>
        <button v-if="isMobile" class="ui-drawer-close" aria-label="关闭菜单" @click="toggleSidebar">
          <font-awesome-icon icon="times" />
        </button>
      </div>

      <nav class="ui-nav">
        <div v-for="group in groupedMenus" :key="group.label" class="ui-nav-group">
          <div v-show="!sidebarCollapsed || isMobile" class="ui-nav-label">{{ group.label }}</div>
          <button
            v-for="item in group.items"
            :key="item.id"
            class="ui-nav-item"
            :class="{ 'is-active': activeMenu === item.id }"
            :title="t(item.labelKey)"
            @click="handleMenuClick(item.id)"
          >
            <font-awesome-icon :icon="Array.isArray(item.icon) ? item.icon : item.icon.replace('fa-', '')" />
            <span v-show="!sidebarCollapsed || isMobile">{{ t(item.labelKey) }}</span>
          </button>
        </div>
      </nav>

      <div class="ui-sidebar-foot">
        <a
          class="ui-nav-item"
          href="https://github.com/ohmyray/UDX710-TOOLS"
          target="_blank"
          :title="t('header.openSource')"
        >
          <font-awesome-icon :icon="['fab', 'github']" />
          <span v-show="!sidebarCollapsed || isMobile">{{ t('header.openSource') }}</span>
        </a>
        <button class="ui-nav-item" title="退出登录" @click="handleLogout">
          <font-awesome-icon icon="sign-out-alt" />
          <span v-show="!sidebarCollapsed || isMobile">退出登录</span>
        </button>
        <button v-if="!isMobile" class="ui-collapse-btn" @click="toggleSidebar">
          <font-awesome-icon :icon="sidebarCollapsed ? 'chevron-right' : 'chevron-left'" />
          <span v-if="!sidebarCollapsed">收起侧栏</span>
        </button>
      </div>
    </aside>

    <main class="ui-main" :class="{ 'is-collapsed': sidebarCollapsed && !isMobile }">
      <header class="ui-topbar">
        <div class="ui-topbar-leading">
          <button v-if="isMobile" class="ui-icon-btn" aria-label="打开菜单" @click="toggleSidebar">
            <font-awesome-icon icon="bars" />
          </button>
          <div class="ui-page-title">
            <h2>{{ t(menuMap[activeMenu].labelKey) }}</h2>
            <p>{{ t('header.realtimeMonitor') }}</p>
          </div>
        </div>
        <div class="ui-topbar-actions">
          <span class="ui-status-chip" :class="{ 'is-syncing': loading }">
            <i class="ui-status-dot" />
            {{ loading ? t('common.syncing') : t('common.connected') }}
          </span>
          <button
            class="ui-icon-btn"
            :title="isDark ? t('settings.lightMode') : t('settings.darkMode')"
            @click="toggleTheme"
          >
            <font-awesome-icon :icon="isDark ? 'sun' : 'moon'" />
          </button>
          <button class="ui-icon-btn" title="刷新" :disabled="loading" @click="fetchSystemInfo(true)">
            <font-awesome-icon icon="sync-alt" :spin="loading" />
          </button>
          <div class="ui-update-time">
            <span>{{ t('common.lastUpdate') }}</span>
            <strong>{{ lastUpdate || '--:--:--' }}</strong>
          </div>
        </div>
      </header>

      <div class="ui-content">
        <SecuritySetup
          v-if="!securitySet && !securityChecking"
          @setup-complete="handleSecuritySetup"
        />
        <Transition v-else name="fade" mode="out-in">
          <component
            v-if="currentPageComponent"
            :is="currentPageComponent"
            :key="activeMenu"
          />
        </Transition>
      </div>
    </main>

    <nav v-if="isMobile" class="ui-bottom-nav">
      <button
        v-for="item in bottomMenus"
        :key="item.id"
        class="ui-bottom-item"
        :class="{ 'is-active': activeMenu === item.id }"
        @click="handleMenuClick(item.id)"
      >
        <font-awesome-icon :icon="Array.isArray(item.icon) ? item.icon : item.icon.replace('fa-', '')" />
        <span>{{ t(item.labelKey) }}</span>
      </button>
    </nav>
    <GlobalToast />
    <GlobalConfirm />
    <!-- 更新通知弹窗 -->
    <UpdateNotification v-if="isAuthenticated" @go-update="handleGoUpdate" />
  </div>
</template>

<style>
.fade-enter-active {
  transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
}
.fade-leave-active {
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}
.fade-enter-from {
  opacity: 0;
  transform: translateX(16px) scale(0.98);
}
.fade-leave-to {
  opacity: 0;
  transform: translateX(-16px) scale(0.98);
}

/* 登录弹窗动画 */
.modal-backdrop-enter-active {
  transition: all 0.3s ease-out;
}
.modal-backdrop-leave-active {
  transition: all 0.2s ease-in;
}
.modal-backdrop-enter-from,
.modal-backdrop-leave-to {
  opacity: 0;
}

.modal-content-enter-active {
  transition: all 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.modal-content-leave-active {
  transition: all 0.2s ease-in;
}
.modal-content-enter-from {
  opacity: 0;
  transform: scale(0.9) translateY(20px);
}
.modal-content-leave-to {
  opacity: 0;
  transform: scale(0.95) translateY(-10px);
}

/* 隐藏浏览器原生密码显示按钮 */
input[type="password"]::-ms-reveal,
input[type="password"]::-ms-clear {
  display: none;
}
input[type="password"]::-webkit-credentials-auto-fill-button,
input[type="password"]::-webkit-clear-button {
  display: none;
}
/* Edge/Chrome 密码眼睛按钮 */
input::-ms-reveal {
  display: none;
}
</style>
