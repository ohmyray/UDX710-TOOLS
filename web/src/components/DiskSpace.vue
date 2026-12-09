<script setup>
import { getDiskUsage } from '../composables/useApi'

const partitions = ref([])
const loading = ref(false)
const error = ref('')
const lastUpdate = ref('')
let refreshTimer = null

function parseDf(text) {
  return String(text || '')
    .split('\n')
    .slice(1)
    .map((line) => {
      const parts = line.trim().split(/\s+/)
      if (parts.length < 6) return null
      const percent = Number.parseInt(parts[4], 10)
      return {
        filesystem: parts[0],
        size: parts[1],
        used: parts[2],
        available: parts[3],
        percent: Number.isFinite(percent) ? percent : 0,
        mount: parts.slice(5).join(' ')
      }
    })
    .filter(Boolean)
}

async function loadDisk() {
  loading.value = true
  error.value = ''
  try {
    const res = await getDiskUsage()
    if (res.Code !== 0) throw new Error(res.Error || '读取磁盘信息失败')
    partitions.value = parseDf(res.Data)
    lastUpdate.value = new Date().toLocaleTimeString()
  } catch (e) {
    error.value = e.message || '读取磁盘信息失败'
  } finally {
    loading.value = false
  }
}

function level(percent) {
  if (percent >= 85) return 'danger'
  if (percent >= 70) return 'warn'
  return 'ok'
}

const keyMounts = computed(() => ({
  data: partitions.value.find((item) => item.mount === '/mnt/userdata'),
  root: partitions.value.find((item) => item.mount === '/'),
  cache: partitions.value.find((item) => item.mount === '/cache'),
  run: partitions.value.find((item) => item.mount === '/run'),
  webui: partitions.value.find((item) => item.mount === '/m_webui')
}))

const primary = computed(() => keyMounts.value.data || keyMounts.value.root)
const overview = computed(() => [
  { title: '系统分区', mount: '/', item: keyMounts.value.root },
  { title: '缓存分区', mount: '/cache', item: keyMounts.value.cache },
  { title: '运行内存盘', mount: '/run', item: keyMounts.value.run },
  { title: 'Web 资源', mount: '/m_webui', item: keyMounts.value.webui }
].filter((entry) => entry.item))

onMounted(() => {
  loadDisk()
  refreshTimer = setInterval(loadDisk, 60000)
})

onUnmounted(() => {
  if (refreshTimer) clearInterval(refreshTimer)
})
</script>

<template>
  <div class="disk-page">
    <div class="disk-toolbar">
      <div>
        <h3>磁盘空间</h3>
        <p>实时查看设备各分区容量与占用情况</p>
      </div>
      <button class="ui-icon-btn" title="刷新" :disabled="loading" @click="loadDisk">
        <font-awesome-icon icon="sync-alt" :spin="loading" />
      </button>
    </div>

    <div v-if="error" class="disk-error">
      <font-awesome-icon icon="triangle-exclamation" />
      <span>{{ error }}</span>
      <button @click="loadDisk">重试</button>
    </div>

    <div v-else-if="loading && !partitions.length" class="disk-loading">
      <font-awesome-icon icon="spinner" spin />
      <span>正在读取分区信息…</span>
    </div>

    <template v-else-if="primary">
      <section class="disk-hero">
        <div class="disk-ring" :class="`is-${level(primary.percent)}`">
          <div
            class="disk-ring-fill"
            :style="{ background: `conic-gradient(var(--disk-color) ${primary.percent}%, transparent 0)` }"
          />
          <div class="disk-ring-inner">
            <strong>{{ primary.percent }}%</strong>
            <span>已使用</span>
          </div>
        </div>
        <div class="disk-hero-info">
          <span class="disk-eyebrow">用户数据分区</span>
          <h4>{{ primary.mount }}</h4>
          <p>{{ primary.filesystem }}</p>
          <div class="disk-hero-stats">
            <div><span>总容量</span><strong>{{ primary.size }}</strong></div>
            <div><span>已使用</span><strong>{{ primary.used }}</strong></div>
            <div><span>可用</span><strong>{{ primary.available }}</strong></div>
          </div>
          <div class="disk-bar disk-bar-lg">
            <i :class="`is-${level(primary.percent)}`" :style="{ width: `${primary.percent}%` }" />
          </div>
        </div>
      </section>

      <section class="disk-overview">
        <article v-for="entry in overview" :key="entry.mount" class="disk-stat">
          <div class="disk-stat-top">
            <span>{{ entry.title }}</span>
            <strong :class="`is-${level(entry.item.percent)}`">{{ entry.item.percent }}%</strong>
          </div>
          <div class="disk-bar">
            <i :class="`is-${level(entry.item.percent)}`" :style="{ width: `${entry.item.percent}%` }" />
          </div>
          <div class="disk-stat-foot">
            <span>{{ entry.item.used }} / {{ entry.item.size }}</span>
            <span>可用 {{ entry.item.available }}</span>
          </div>
        </article>
      </section>

      <section class="disk-panel">
        <div class="disk-panel-head">
          <h4>全部分区</h4>
          <span v-if="lastUpdate">更新于 {{ lastUpdate }}</span>
        </div>
        <div class="disk-table">
          <div class="disk-table-head">
            <span>挂载点</span>
            <span>文件系统</span>
            <span>容量</span>
            <span>已用</span>
            <span>可用</span>
            <span>使用率</span>
          </div>
          <div v-for="item in partitions" :key="item.mount" class="disk-row">
            <span class="disk-mount" data-label="挂载点">{{ item.mount }}</span>
            <span data-label="文件系统">{{ item.filesystem }}</span>
            <span data-label="容量">{{ item.size }}</span>
            <span data-label="已用">{{ item.used }}</span>
            <span data-label="可用">{{ item.available }}</span>
            <span class="disk-percent" data-label="使用率" :class="`is-${level(item.percent)}`">
              {{ item.percent }}%
            </span>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.disk-page { display: flex; flex-direction: column; gap: 20px; }
.disk-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.disk-toolbar h3 { margin: 0; font-size: 18px; font-weight: 650; }
.disk-toolbar p { margin: 4px 0 0; font-size: 12px; color: var(--ui-muted); }

.disk-hero,
.disk-stat,
.disk-panel {
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius);
  background: var(--ui-surface);
}

.disk-hero { padding: 24px; display: flex; align-items: center; gap: 28px; }
.disk-ring {
  --disk-color: #22d3ee;
  position: relative;
  width: 132px;
  height: 132px;
  flex: 0 0 132px;
  border-radius: 50%;
  display: grid;
  place-items: center;
}
.disk-ring.is-warn { --disk-color: #fbbf24; }
.disk-ring.is-danger { --disk-color: #fb7185; }
.disk-ring-fill { position: absolute; inset: 0; border-radius: 50%; opacity: 0.9; }
.disk-ring-inner {
  position: relative;
  width: 104px;
  height: 104px;
  border-radius: 50%;
  background: var(--ui-surface);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.disk-ring-inner strong { font-size: 26px; font-variant-numeric: tabular-nums; }
.disk-ring-inner span { font-size: 11px; color: var(--ui-muted); margin-top: 2px; }
.disk-hero-info { flex: 1; min-width: 0; }
.disk-eyebrow { font-size: 11px; letter-spacing: 1.2px; color: var(--ui-accent); }
.disk-hero-info h4 { margin: 6px 0 2px; font-size: 20px; }
.disk-hero-info > p { margin: 0; font-size: 12px; color: var(--ui-muted); }
.disk-hero-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin: 20px 0 14px; }
.disk-hero-stats div { display: flex; flex-direction: column; gap: 4px; }
.disk-hero-stats span { font-size: 11px; color: var(--ui-muted); }
.disk-hero-stats strong { font-size: 16px; font-variant-numeric: tabular-nums; }

.disk-overview { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; }
.disk-stat { padding: 18px; }
.disk-stat-top { display: flex; align-items: center; justify-content: space-between; font-size: 13px; }
.disk-stat-top span { color: var(--ui-muted); }
.disk-stat-top strong,
.disk-percent { font-variant-numeric: tabular-nums; }
.is-ok { color: #22d3ee; }
.is-warn { color: #fbbf24; }
.is-danger { color: #fb7185; }

.disk-bar { height: 6px; margin: 12px 0 10px; border-radius: 999px; background: rgba(148, 163, 184, 0.16); overflow: hidden; }
.disk-bar-lg { height: 8px; margin: 0; }
.disk-bar i { display: block; height: 100%; border-radius: inherit; background: var(--ui-accent); }
.disk-bar i.is-warn { background: #fbbf24; }
.disk-bar i.is-danger { background: #fb7185; }
.disk-stat-foot { display: flex; justify-content: space-between; gap: 10px; font-size: 11px; color: var(--ui-muted); }

.disk-panel { overflow: hidden; }
.disk-panel-head { padding: 18px 20px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid var(--ui-border); }
.disk-panel-head h4 { margin: 0; font-size: 14px; }
.disk-panel-head span { font-size: 11px; color: var(--ui-muted); }
.disk-table-head,
.disk-row { display: grid; grid-template-columns: 1.4fr 1.3fr 0.8fr 0.8fr 0.8fr 0.7fr; align-items: center; gap: 10px; padding: 12px 20px; }
.disk-table-head { font-size: 11px; color: var(--ui-muted); background: rgba(148, 163, 184, 0.06); }
.disk-row { font-size: 12px; border-top: 1px solid var(--ui-border); }
.disk-row:hover { background: var(--ui-accent-soft); }
.disk-mount { font-weight: 600; }
.disk-percent { text-align: right; }

.disk-error,
.disk-loading {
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
.disk-error button { padding: 8px 14px; border-radius: 10px; border: 1px solid var(--ui-border-strong); background: transparent; color: var(--ui-accent); }

@media (max-width: 767px) {
  .disk-page { gap: 14px; }
  .disk-hero { padding: 18px; flex-direction: column; gap: 18px; text-align: center; }
  .disk-hero-stats { margin: 16px 0 12px; }
  .disk-table-head { display: none; }
  .disk-row {
    grid-template-columns: 1fr 1fr;
    gap: 8px 12px;
    padding: 14px 16px;
  }
  .disk-row span { display: flex; justify-content: space-between; gap: 8px; }
  .disk-row span::before { content: attr(data-label); color: var(--ui-muted); font-size: 11px; }
  .disk-row .disk-mount { grid-column: 1 / -1; }
  .disk-percent { text-align: left; }
}
</style>
