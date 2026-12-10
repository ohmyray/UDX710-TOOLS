<script setup>
import {
  executeShell,
  getFirewallRules,
  getListeningPorts
} from '../composables/useApi'
import { useConfirm } from '../composables/useConfirm'
import { useToast } from '../composables/useToast'

const { success, error: showError } = useToast()
const { confirm } = useConfirm()

const activeTab = ref('ports')
const ports = ref([])
const rules = ref([])
const loading = ref(false)
const actionLoading = ref(false)
const error = ref('')
const keyword = ref('')
const lastUpdate = ref('')
const form = reactive({
  protocol: 'tcp',
  port: '',
  source: '',
  action: 'ACCEPT'
})

function checkResult(res, label) {
  if (res.Code !== 0) throw new Error(res.Error || res.Data || `${label}失败`)
  return res.Data || ''
}

function parsePorts(text) {
  return String(text || '')
    .split('\n')
    .slice(2)
    .map((line) => {
      const match = line.trim().match(/^(\S+)\s+(\d+)\s+(\d+)\s+(\S+)\s+(\S+)\s+(\S+)?/)
      if (!match) return null
      const local = match[4]
      const index = local.lastIndexOf(':')
      const bind = index >= 0 ? local.slice(0, index) : local
      const port = index >= 0 ? local.slice(index + 1) : '-'
      return {
        protocol: match[1],
        recv: Number(match[2]),
        send: Number(match[3]),
        bind,
        port,
        state: match[6] || '-',
        public: bind === '0.0.0.0' || bind === '::' || bind === '*'
      }
    })
    .filter(Boolean)
}

function parseRules(text) {
  return String(text || '')
    .split('\n')
    .slice(2)
    .map((line) => {
      const match = line.trim().match(/^(\d+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(.*)$/)
      if (!match) return null
      const extra = match[6]
      const portMatch = extra.match(/(?:dpt|spt):(\d+)/)
      return {
        num: Number(match[1]),
        target: match[2],
        protocol: match[3],
        source: match[4],
        destination: match[5],
        port: portMatch ? portMatch[1] : '-',
        extra
      }
    })
    .filter(Boolean)
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [portRes, ruleRes] = await Promise.allSettled([getListeningPorts(), getFirewallRules()])
    if (portRes.status === 'fulfilled') {
      ports.value = parsePorts(checkResult(portRes.value, '读取端口'))
    } else {
      throw portRes.reason
    }
    if (ruleRes.status === 'fulfilled') {
      rules.value = parseRules(checkResult(ruleRes.value, '读取规则'))
    } else {
      throw ruleRes.reason
    }
    lastUpdate.value = new Date().toLocaleTimeString()
  } catch (e) {
    error.value = e.message || '读取数据失败'
  } finally {
    loading.value = false
  }
}

async function addRule() {
  const port = Number(form.port)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    showError('端口需为 1-65535')
    return
  }
  const source = form.source.trim()
  if (source && !/^[0-9a-fA-F:.\/]+$/.test(source)) {
    showError('来源地址格式不正确')
    return
  }

  const protocols = form.protocol === 'all' ? ['tcp', 'udp'] : [form.protocol]
  const sourcePart = source ? `-s ${source} ` : ''
  const command = protocols
    .map((protocol) => `iptables -A INPUT_SERVICE_CUST_ACL ${sourcePart}-p ${protocol} --dport ${port} -j ${form.action}`)
    .join(' && ')

  actionLoading.value = true
  try {
    checkResult(await executeShell(command), '添加规则')
    success('规则已添加')
    form.port = ''
    await load()
  } catch (e) {
    showError(e.message || '添加规则失败')
  } finally {
    actionLoading.value = false
  }
}

async function removeRule(rule) {
  const accepted = await confirm({
    title: '删除防火墙规则',
    message: `确定删除第 ${rule.num} 条规则？此操作立即生效。`,
    confirmText: '删除',
    danger: true
  })
  if (!accepted) return
  actionLoading.value = true
  try {
    checkResult(await executeShell(`iptables -D INPUT_SERVICE_CUST_ACL ${rule.num}`), '删除规则')
    success('规则已删除')
    await load()
  } catch (e) {
    showError(e.message || '删除规则失败')
  } finally {
    actionLoading.value = false
  }
}

const visiblePorts = computed(() => {
  const kw = keyword.value.trim()
  if (!kw) return ports.value
  return ports.value.filter((item) => `${item.port} ${item.bind} ${item.protocol}`.includes(kw))
})

const stats = computed(() => ({
  tcp: ports.value.filter((item) => item.protocol === 'tcp').length,
  udp: ports.value.filter((item) => item.protocol === 'udp').length,
  public: ports.value.filter((item) => item.public).length,
  rules: rules.value.length
}))

onMounted(load)
</script>

<template>
  <div class="fw-page">
    <div class="fw-toolbar">
      <div class="fw-tabs">
        <button :class="{ active: activeTab === 'ports' }" @click="activeTab = 'ports'">监听端口</button>
        <button :class="{ active: activeTab === 'firewall' }" @click="activeTab = 'firewall'">防火墙规则</button>
      </div>
      <button class="ui-icon-btn" title="刷新" :disabled="loading" @click="load">
        <font-awesome-icon icon="sync-alt" :spin="loading" />
      </button>
    </div>

    <div v-if="error" class="fw-state">
      <font-awesome-icon icon="triangle-exclamation" />
      <span>{{ error }}</span>
      <button @click="load">重试</button>
    </div>

    <div v-else-if="loading && !ports.length" class="fw-state">
      <font-awesome-icon icon="spinner" spin />
      <span>正在读取网络配置…</span>
    </div>

    <template v-else>
      <section v-if="activeTab === 'ports'" class="fw-section">
        <div class="fw-stats">
          <div class="fw-stat"><span>TCP 监听</span><strong>{{ stats.tcp }}</strong></div>
          <div class="fw-stat"><span>UDP 监听</span><strong>{{ stats.udp }}</strong></div>
          <div class="fw-stat"><span>对外监听</span><strong>{{ stats.public }}</strong></div>
          <div class="fw-stat"><span>自定义规则</span><strong>{{ stats.rules }}</strong></div>
        </div>

        <div class="fw-panel">
          <div class="fw-panel-head">
            <div class="fw-search">
              <input v-model="keyword" type="search" placeholder="搜索端口或监听地址">
            </div>
            <span v-if="lastUpdate">更新于 {{ lastUpdate }}</span>
          </div>
          <div class="fw-table fw-table-ports">
            <div class="fw-table-head">
              <span>协议</span><span>端口</span><span>监听地址</span><span>范围</span><span>状态</span>
            </div>
            <div v-for="item in visiblePorts" :key="`${item.protocol}-${item.bind}-${item.port}`" class="fw-row">
              <span data-label="协议"><i class="fw-proto" :class="`is-${item.protocol}`">{{ item.protocol.toUpperCase() }}</i></span>
              <span data-label="端口" class="fw-port">{{ item.port }}</span>
              <span data-label="监听地址">{{ item.bind }}</span>
              <span data-label="范围">
                <i class="fw-scope" :class="item.public ? 'is-public' : 'is-local'">
                  {{ item.public ? '全部网卡' : '本机' }}
                </i>
              </span>
              <span data-label="状态">{{ item.state }}</span>
            </div>
            <div v-if="!visiblePorts.length" class="fw-empty">没有匹配的监听端口</div>
          </div>
        </div>
      </section>

      <section v-else class="fw-section">
        <div class="fw-panel fw-form">
          <div class="fw-panel-head"><h4>添加放行 / 阻断规则</h4></div>
          <div class="fw-form-grid">
            <label>
              <span>协议</span>
              <select v-model="form.protocol">
                <option value="tcp">TCP</option>
                <option value="udp">UDP</option>
                <option value="all">TCP + UDP</option>
              </select>
            </label>
            <label>
              <span>端口</span>
              <input v-model="form.port" type="number" min="1" max="65535" placeholder="例如 8080">
            </label>
            <label>
              <span>来源 IP（可选）</span>
              <input v-model="form.source" type="text" placeholder="例如 192.168.88.0/24">
            </label>
            <label>
              <span>动作</span>
              <select v-model="form.action">
                <option value="ACCEPT">放行 ACCEPT</option>
                <option value="DROP">阻断 DROP</option>
              </select>
            </label>
          </div>
          <div class="fw-form-actions">
            <span>规则写入自定义链 INPUT_SERVICE_CUST_ACL</span>
            <button class="fw-primary" :disabled="actionLoading" @click="addRule">
              <font-awesome-icon v-if="actionLoading" icon="spinner" spin />
              <font-awesome-icon v-else icon="plus" />
              添加规则
            </button>
          </div>
        </div>

        <div class="fw-panel">
          <div class="fw-panel-head">
            <h4>现有规则</h4>
            <span>{{ rules.length }} 条</span>
          </div>
          <div class="fw-table fw-table-rules">
            <div class="fw-table-head">
              <span>序号</span><span>动作</span><span>协议</span><span>来源</span><span>端口</span><span>说明</span><span>操作</span>
            </div>
            <div v-for="rule in rules" :key="rule.num" class="fw-row">
              <span data-label="序号">{{ rule.num }}</span>
              <span data-label="动作">
                <i class="fw-action" :class="rule.target === 'ACCEPT' ? 'is-allow' : 'is-block'">{{ rule.target }}</i>
              </span>
              <span data-label="协议">{{ rule.protocol }}</span>
              <span data-label="来源">{{ rule.source }}</span>
              <span data-label="端口" class="fw-port">{{ rule.port }}</span>
              <span data-label="说明" class="fw-extra">{{ rule.extra }}</span>
              <span data-label="操作">
                <button class="fw-danger" :disabled="actionLoading" @click="removeRule(rule)">删除</button>
              </span>
            </div>
            <div v-if="!rules.length" class="fw-empty">暂无自定义规则</div>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.fw-page { display: flex; flex-direction: column; gap: 18px; }
.fw-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.fw-tabs { display: flex; gap: 6px; padding: 4px; border-radius: 12px; border: 1px solid var(--ui-border); background: var(--ui-surface-2); }
.fw-tabs button { padding: 8px 16px; border: 0; border-radius: 9px; background: transparent; color: var(--ui-muted); font-size: 13px; }
.fw-tabs button.active { background: var(--ui-accent-soft); color: var(--ui-accent); font-weight: 600; }

.fw-section { display: flex; flex-direction: column; gap: 16px; }
.fw-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 14px; }
.fw-stat { padding: 16px 18px; display: flex; flex-direction: column; gap: 8px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius); background: var(--ui-surface); }
.fw-stat span { font-size: 12px; color: var(--ui-muted); }
.fw-stat strong { font-size: 24px; font-variant-numeric: tabular-nums; }

.fw-panel { border: 1px solid var(--ui-border); border-radius: var(--ui-radius); background: var(--ui-surface); overflow: hidden; }
.fw-panel-head { padding: 16px 20px; display: flex; align-items: center; justify-content: space-between; gap: 12px; border-bottom: 1px solid var(--ui-border); }
.fw-panel-head h4 { margin: 0; font-size: 14px; }
.fw-panel-head > span { font-size: 11px; color: var(--ui-muted); }
.fw-search { flex: 1; max-width: 320px; }
.fw-search input { width: 100%; height: 40px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--ui-border); background: var(--ui-surface-2); color: var(--ui-text); outline: none; font-size: 13px; }
.fw-search input:focus { border-color: var(--ui-accent); }

.fw-table-head, .fw-row { display: grid; align-items: center; gap: 10px; padding: 12px 20px; font-size: 12px; }
.fw-table-ports .fw-table-head, .fw-table-ports .fw-row { grid-template-columns: 0.7fr 0.8fr 1.5fr 1fr 1fr; }
.fw-table-rules .fw-table-head, .fw-table-rules .fw-row { grid-template-columns: 0.5fr 0.8fr 0.6fr 1.2fr 0.7fr 1.8fr 0.7fr; }
.fw-table-head { background: rgba(148, 163, 184, 0.06); color: var(--ui-muted); font-size: 11px; }
.fw-row { border-top: 1px solid var(--ui-border); }
.fw-row:hover { background: var(--ui-accent-soft); }
.fw-port { font-variant-numeric: tabular-nums; font-weight: 600; }
.fw-extra { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ui-muted); }

.fw-proto, .fw-scope, .fw-action { font-style: normal; padding: 3px 8px; border-radius: 999px; font-size: 11px; border: 1px solid currentColor; }
.fw-proto.is-tcp, .fw-scope.is-public, .fw-action.is-allow { color: #22d3ee; }
.fw-proto.is-udp { color: #a78bfa; }
.fw-scope.is-local { color: #fbbf24; }
.fw-action.is-block { color: #fb7185; }
.fw-empty { padding: 32px; text-align: center; color: var(--ui-muted); font-size: 13px; }

.fw-form-grid { padding: 18px 20px; display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; }
.fw-form-grid label { display: flex; flex-direction: column; gap: 8px; }
.fw-form-grid label > span { font-size: 12px; color: var(--ui-muted); }
.fw-form-grid input, .fw-form-grid select { height: 42px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--ui-border); background: var(--ui-surface-2); color: var(--ui-text); outline: none; font-size: 13px; }
.fw-form-grid input:focus, .fw-form-grid select:focus { border-color: var(--ui-accent); }
.fw-form-actions { padding: 0 20px 18px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.fw-form-actions > span { font-size: 11px; color: var(--ui-muted); }
.fw-primary, .fw-danger { display: inline-flex; align-items: center; gap: 8px; padding: 9px 16px; border-radius: 10px; border: 0; font-size: 13px; cursor: pointer; }
.fw-primary { background: linear-gradient(135deg, #22d3ee, #3b82f6); color: #06111f; font-weight: 600; }
.fw-danger { border: 1px solid rgba(251, 113, 133, 0.4); background: transparent; color: #fb7185; }
.fw-primary:disabled, .fw-danger:disabled { opacity: 0.5; cursor: not-allowed; }

.fw-state { min-height: 180px; display: flex; align-items: center; justify-content: center; gap: 12px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius); background: var(--ui-surface); color: var(--ui-muted); font-size: 13px; }
.fw-state button { padding: 8px 14px; border-radius: 10px; border: 1px solid var(--ui-border-strong); background: transparent; color: var(--ui-accent); }

@media (max-width: 767px) {
  .fw-page { gap: 14px; }
  .fw-table-head { display: none; }
  .fw-row { grid-template-columns: 1fr 1fr; gap: 8px 12px; padding: 14px 16px; }
  .fw-row span { display: flex; justify-content: space-between; gap: 8px; }
  .fw-row span::before { content: attr(data-label); color: var(--ui-muted); font-size: 11px; }
  .fw-extra { grid-column: 1 / -1; white-space: normal; }
  .fw-form-actions > span { width: 100%; }
}
</style>
