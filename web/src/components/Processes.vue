<script setup>
import { getProcessList } from '../composables/useApi'

const processes = ref([])
const keyword = ref('')
const showKernel = ref(false)
const loading = ref(false)
const error = ref('')
const lastUpdate = ref('')
const sortKey = ref('vsz')
const sortDesc = ref(true)
let refreshTimer = null

function parseVsz(value) {
  const text = String(value || '').trim()
  if (text.endsWith('m') || text.endsWith('M')) return Number.parseFloat(text) * 1024 * 1024 || 0
  return Number.parseFloat(text) * 1024 || 0
}

function formatVsz(bytes) {
  if (!bytes) return '0'
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)}M`
  return `${Math.round(bytes / 1024)}K`
}

function parsePs(text) {
  return String(text || '')
    .split('\n')
    .slice(1)
    .map((line) => {
      const match = line.trim().match(/^(\d+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(.*)$/)
      if (!match) return null
      const vsz = parseVsz(match[3])
      return {
        pid: Number(match[1]),
        user: match[2],
        vsz,
        vszText: match[3],
        stat: match[4],
        command: match[5],
        kernel: vsz === 0 && match[5].startsWith('[')
      }
    })
    .filter(Boolean)
}

function stateLabel(stat) {
  const labels = { R: '运行', S: '睡眠', D: '不可中断', Z: '僵尸', T: '停止', I: '空闲' }
  return labels[String(stat || '')[0]] || stat || '-'
}

function stateClass(stat) {
  const first = String(stat || '')[0]
  if (first === 'Z' || first === 'D') return 'danger'
  if (first === 'S' || first === 'I') return 'warn'
  return 'ok'
}

async function loadProcesses(showLoading = false) {
  if (showLoading) loading.value = true
  error.value = ''
  try {
    const res = await getProcessList()
    if (res.Code !== 0) throw new Error(res.Error || '读取进程信息失败')
    processes.value = parsePs(res.Data)
    lastUpdate.value = new Date().toLocaleTimeString()
  } catch (e) {
    error.value = e.message || '读取进程信息失败'
  } finally {
    if (showLoading) loading.value = false
  }
}

function sortBy(key) {
  if (sortKey.value === key) {
    sortDesc.value = !sortDesc.value
  } else {
    sortKey.value = key
    sortDesc.value = true
  }
}

const visibleProcesses = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  let list = processes.value.filter((item) => showKernel.value || !item.kernel)
  if (kw) {
    list = list.filter((item) =>
      String(item.pid).includes(kw)
      || item.user.toLowerCase().includes(kw)
      || item.command.toLowerCase().includes(kw)
    )
  }
  return [...list].sort((a, b) => {
    const left = sortKey.value === 'pid' ? a.pid : a.vsz
    const right = sortKey.value === 'pid' ? b.pid : b.vsz
    return sortDesc.value ? right - left : left - right
  })
})

const stats = computed(() => ({
  total: processes.value.length,
  apps: processes.value.filter((item) => !item.kernel).length,
  kernel: processes.value.filter((item) => item.kernel).length,
  top: [...processes.value].sort((a, b) => b.vsz - a.vsz)[0]
}))

onMounted(() => {
  loadProcesses(true)
  refreshTimer = setInterval(() => loadProcesses(false), 10000)
})

onUnmounted(() => {
  if (refreshTimer) clearInterval(refreshTimer)
})
</script>

<template>
  <div class="proc-page">
    <div class="proc-toolbar">
      <div class="proc-search">
        <input v-model="keyword" type="search" placeholder="搜索进程名、PID 或用户">
      </div>
      <label class="proc-toggle">
        <input v-model="showKernel" type="checkbox">
        <span>内核线程</span>
      </label>
      <button class="ui-icon-btn" title="刷新" :disabled="loading" @click="loadProcesses">
        <font-awesome-icon icon="sync-alt" :spin="loading" />
      </button>
    </div>

    <div v-if="error" class="proc-state">
      <font-awesome-icon icon="triangle-exclamation" />
      <span>{{ error }}</span>
      <button @click="loadProcesses">重试</button>
    </div>

    <div v-else-if="loading && !processes.length" class="proc-state">
      <font-awesome-icon icon="spinner" spin />
      <span>正在读取进程列表…</span>
    </div>

    <template v-else>
      <section class="proc-stats">
        <div class="proc-stat">
          <span>全部进程</span>
          <strong>{{ stats.total }}</strong>
        </div>
        <div class="proc-stat">
          <span>用户进程</span>
          <strong>{{ stats.apps }}</strong>
        </div>
        <div class="proc-stat">
          <span>内核线程</span>
          <strong>{{ stats.kernel }}</strong>
        </div>
        <div class="proc-stat proc-stat-wide">
          <span>内存占用最高</span>
          <strong v-if="stats.top" :title="stats.top.command">{{ stats.top.command.split('/').pop() }}</strong>
          <small v-if="stats.top">{{ formatVsz(stats.top.vsz) }}</small>
        </div>
      </section>

      <section class="proc-panel">
        <div class="proc-panel-head">
          <h4>进程列表</h4>
          <span v-if="lastUpdate">更新于 {{ lastUpdate }} · {{ visibleProcesses.length }} 项</span>
        </div>
        <div class="proc-table">
          <div class="proc-table-head">
            <button @click="sortBy('pid')">PID <span v-if="sortKey === 'pid'">{{ sortDesc ? '↓' : '↑' }}</span></button>
            <span>用户</span>
            <button @click="sortBy('vsz')">虚拟内存 <span v-if="sortKey === 'vsz'">{{ sortDesc ? '↓' : '↑' }}</span></button>
            <span>状态</span>
            <span>命令</span>
          </div>
          <div v-for="item in visibleProcesses" :key="item.pid" class="proc-row">
            <span data-label="PID" class="proc-pid">{{ item.pid }}</span>
            <span data-label="用户">{{ item.user }}</span>
            <span data-label="虚拟内存" class="proc-mem">{{ formatVsz(item.vsz) }}</span>
            <span data-label="状态">
              <i class="proc-state-badge" :class="`is-${stateClass(item.stat)}`">{{ stateLabel(item.stat) }}</i>
            </span>
            <span data-label="命令" class="proc-command" :title="item.command">{{ item.command }}</span>
          </div>
          <div v-if="!visibleProcesses.length" class="proc-empty">没有匹配的进程</div>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.proc-page { display: flex; flex-direction: column; gap: 18px; }
.proc-toolbar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.proc-search { flex: 1; min-width: 220px; }
.proc-search input {
  width: 100%;
  height: 44px;
  padding: 0 14px;
  border-radius: 12px;
  border: 1px solid var(--ui-border);
  background: var(--ui-surface-2);
  color: var(--ui-text);
  outline: none;
  font-size: 14px;
}
.proc-search input:focus { border-color: var(--ui-accent); box-shadow: 0 0 0 3px var(--ui-accent-soft); }
.proc-toggle { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--ui-muted); cursor: pointer; }
.proc-toggle input { width: 18px; height: 18px; accent-color: var(--ui-accent); }

.proc-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; }
.proc-stat {
  padding: 18px;
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius);
  background: var(--ui-surface);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.proc-stat span { font-size: 12px; color: var(--ui-muted); }
.proc-stat strong { font-size: 26px; font-variant-numeric: tabular-nums; }
.proc-stat-wide strong { font-size: 16px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.proc-stat small { font-size: 11px; color: var(--ui-accent); }

.proc-panel { border: 1px solid var(--ui-border); border-radius: var(--ui-radius); background: var(--ui-surface); overflow: hidden; }
.proc-panel-head { padding: 16px 20px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--ui-border); }
.proc-panel-head h4 { margin: 0; font-size: 14px; }
.proc-panel-head span { font-size: 11px; color: var(--ui-muted); }

.proc-table-head,
.proc-row { display: grid; grid-template-columns: 0.6fr 0.8fr 0.8fr 0.7fr 3fr; align-items: center; gap: 10px; padding: 12px 20px; }
.proc-table-head { background: rgba(148, 163, 184, 0.06); font-size: 11px; color: var(--ui-muted); }
.proc-table-head button { border: 0; background: transparent; color: inherit; font-size: 11px; text-align: left; padding: 0; }
.proc-table-head button:hover { color: var(--ui-accent); }
.proc-row { border-top: 1px solid var(--ui-border); font-size: 12px; }
.proc-row:hover { background: var(--ui-accent-soft); }
.proc-pid, .proc-mem { font-variant-numeric: tabular-nums; }
.proc-command { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ui-muted); }
.proc-state-badge { font-style: normal; padding: 3px 8px; border-radius: 999px; font-size: 11px; border: 1px solid currentColor; }
.proc-state-badge.is-ok { color: #22d3ee; }
.proc-state-badge.is-warn { color: #fbbf24; }
.proc-state-badge.is-danger { color: #fb7185; }
.proc-empty { padding: 32px; text-align: center; color: var(--ui-muted); font-size: 13px; }

.proc-state {
  min-height: 180px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius);
  background: var(--ui-surface);
  color: var(--ui-muted);
  font-size: 13px;
}
.proc-state button { padding: 8px 14px; border-radius: 10px; border: 1px solid var(--ui-border-strong); background: transparent; color: var(--ui-accent); }

@media (max-width: 767px) {
  .proc-page { gap: 14px; }
  .proc-search { min-width: 100%; }
  .proc-table-head { display: none; }
  .proc-row { grid-template-columns: 1fr 1fr; gap: 8px 12px; padding: 14px 16px; }
  .proc-row span { display: flex; justify-content: space-between; gap: 8px; }
  .proc-row span::before { content: attr(data-label); color: var(--ui-muted); font-size: 11px; }
  .proc-command { grid-column: 1 / -1; white-space: normal; word-break: break-all; }
}
</style>
