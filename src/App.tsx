import { useEffect, useState } from "react"
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { Box, Cpu, Layers, MemoryStick, Server, ShipWheel } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"

/* ---------- Config em runtime (injetada pelo container via Downward API) ---------- */
type RuntimeConfig = Partial<Record<
  "clusterName" | "podName" | "namespace" | "nodeName" | "podIp" | "image" | "version",
  string
>>
const rc: RuntimeConfig = (window as unknown as { __DASHKUBE__?: RuntimeConfig }).__DASHKUBE__ ?? {}

const pod = {
  name: rc.podName || "dashkube-7c9f8d6b5-x2k4p",
  namespace: rc.namespace || "dashkube",
  node: rc.nodeName || "worker-01",
  ip: rc.podIp || "10.244.1.17",
  image: rc.image || "dashkube:latest",
  version: rc.version || "1.0.0",
}

const cluster = {
  name: rc.clusterName || "k8s-gitops-lab",
  k8s: "v1.31.2",
  runtime: "containerd 1.7",
  cni: "Cilium",
  gitops: "Argo CD · Synced",
}

const nodes = [
  { name: "control-plane", role: "master", cpu: 38, mem: 52 },
  { name: "worker-01", role: "worker", cpu: 64, mem: 71 },
  { name: "worker-02", role: "worker", cpu: 47, mem: 58 },
]

const podsByNamespace = [
  { ns: "kube-system", running: 14, pending: 0, failed: 0 },
  { ns: "argocd", running: 7, pending: 0, failed: 0 },
  { ns: "dashkube", running: 3, pending: 1, failed: 0 },
  { ns: "monitoring", running: 6, pending: 0, failed: 1 },
  { ns: "ingress", running: 2, pending: 0, failed: 0 },
  { ns: "default", running: 4, pending: 1, failed: 0 },
]

/* ---------- Métricas simuladas ao vivo ---------- */
type Point = { t: string; cpu: number; mem: number }
const POINTS = 30
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const hhmmss = (d: Date) => d.toLocaleTimeString("pt-BR", { hour12: false })

function seed(): Point[] {
  const now = Date.now()
  let cpu = 120, mem = 180
  return Array.from({ length: POINTS }, (_, i) => {
    cpu = clamp(cpu + (Math.random() - 0.5) * 40, 40, 400)
    mem = clamp(mem + (Math.random() - 0.5) * 16, 120, 400)
    return { t: hhmmss(new Date(now - (POINTS - i) * 2000)), cpu: Math.round(cpu), mem: Math.round(mem) }
  })
}

function useLiveMetrics() {
  const [data, setData] = useState<Point[]>(seed)
  useEffect(() => {
    const id = setInterval(() => {
      setData((prev) => {
        const last = prev[prev.length - 1]
        const next = {
          t: hhmmss(new Date()),
          cpu: Math.round(clamp(last.cpu + (Math.random() - 0.5) * 50, 40, 400)),
          mem: Math.round(clamp(last.mem + (Math.random() - 0.5) * 18, 120, 400)),
        }
        return [...prev.slice(1), next]
      })
    }, 2000)
    return () => clearInterval(id)
  }, [])
  return data
}

function useClock() {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  return now
}

const START = Date.now() - (3 * 86400 + 4 * 3600 + 12 * 60) * 1000
function age(now: Date) {
  const s = Math.floor((now.getTime() - START) / 1000)
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60)
  return `${d}d ${h}h ${m}m`
}

/* ---------- Charts config ---------- */
const usageConfig = {
  cpu: { label: "CPU (millicores)", color: "var(--chart-1)" },
  mem: { label: "Memória (MiB)", color: "var(--chart-2)" },
} satisfies ChartConfig

const nsConfig = {
  running: { label: "Running", color: "var(--chart-2)" },
  pending: { label: "Pending", color: "var(--chart-3)" },
  failed: { label: "Failed", color: "var(--chart-5)" },
} satisfies ChartConfig

/* ---------- Componentes ---------- */
function Kpi({ icon: Icon, label, value, hint, percent }: {
  icon: React.ElementType; label: string; value: string; hint: string; percent?: number
}) {
  return (
    <Card size="sm" className="gap-2">
      <CardContent className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-muted-foreground">
          <span className="text-xs font-medium uppercase tracking-wide">{label}</span>
          <Icon className="size-4" />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-semibold tabular-nums">{value}</span>
          <span className="text-xs text-muted-foreground">{hint}</span>
        </div>
        {percent !== undefined && <Progress value={percent} />}
      </CardContent>
    </Card>
  )
}

function Row({ k, v, mono }: { k: string; v: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="shrink-0 text-muted-foreground">{k}</span>
      <span className={`truncate text-right ${mono ? "font-mono text-xs" : ""}`}>{v}</span>
    </div>
  )
}

export default function App() {
  const data = useLiveMetrics()
  const now = useClock()
  const last = data[data.length - 1]

  const totalPods = podsByNamespace.reduce((a, n) => a + n.running + n.pending + n.failed, 0)
  const runningPods = podsByNamespace.reduce((a, n) => a + n.running, 0)
  const avgCpu = Math.round(nodes.reduce((a, n) => a + n.cpu, 0) / nodes.length)
  const avgMem = Math.round(nodes.reduce((a, n) => a + n.mem, 0) / nodes.length)

  return (
    <div className="flex h-dvh flex-col gap-3 overflow-hidden p-4">
      {/* Header */}
      <header className="flex shrink-0 items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-[var(--chart-1)]/15 text-[var(--chart-1)]">
            <ShipWheel className="size-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold leading-tight">DashKube</h1>
            <p className="text-xs text-muted-foreground">
              Cluster <span className="font-mono text-foreground">{cluster.name}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="outline" className="gap-1.5">
            <span className="size-2 animate-pulse rounded-full bg-[var(--chart-2)]" />
            Cluster saudável
          </Badge>
          <span className="font-mono text-sm tabular-nums text-muted-foreground">{hhmmss(now)}</span>
        </div>
      </header>

      {/* KPIs */}
      <section className="grid shrink-0 grid-cols-4 gap-3">
        <Kpi icon={Server} label="Nodes" value={`${nodes.length}/${nodes.length}`} hint="Ready" />
        <Kpi icon={Box} label="Pods" value={`${runningPods}/${totalPods}`} hint="Running" />
        <Kpi icon={Cpu} label="CPU do cluster" value={`${avgCpu}%`} hint="média dos nodes" percent={avgCpu} />
        <Kpi icon={MemoryStick} label="Memória do cluster" value={`${avgMem}%`} hint="média dos nodes" percent={avgMem} />
      </section>

      {/* Main */}
      <main className="grid min-h-0 flex-1 grid-cols-12 gap-3">
        {/* Gráficos */}
        <div className="col-span-8 grid min-h-0 grid-rows-2 gap-3">
          <Card size="sm" className="min-h-0">
            <CardHeader>
              <CardTitle>Consumo do pod</CardTitle>
              <CardDescription>
                CPU {last.cpu}m · Memória {last.mem}Mi · atualiza a cada 2s
              </CardDescription>
            </CardHeader>
            <CardContent className="min-h-0 flex-1">
              <ChartContainer config={usageConfig} className="aspect-auto h-full w-full">
                <AreaChart data={data} margin={{ left: 0, right: 8, top: 4 }}>
                  <defs>
                    {(["cpu", "mem"] as const).map((k) => (
                      <linearGradient key={k} id={`g-${k}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={`var(--color-${k})`} stopOpacity={0.35} />
                        <stop offset="95%" stopColor={`var(--color-${k})`} stopOpacity={0} />
                      </linearGradient>
                    ))}
                  </defs>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="t" tickLine={false} axisLine={false} minTickGap={40} />
                  <YAxis tickLine={false} axisLine={false} width={36} />
                  <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Area dataKey="cpu" type="monotone" stroke="var(--color-cpu)" fill="url(#g-cpu)" strokeWidth={2} isAnimationActive={false} />
                  <Area dataKey="mem" type="monotone" stroke="var(--color-mem)" fill="url(#g-mem)" strokeWidth={2} isAnimationActive={false} />
                </AreaChart>
              </ChartContainer>
            </CardContent>
          </Card>

          <Card size="sm" className="min-h-0">
            <CardHeader>
              <CardTitle>Pods por namespace</CardTitle>
              <CardDescription>Distribuição por status em {podsByNamespace.length} namespaces</CardDescription>
            </CardHeader>
            <CardContent className="min-h-0 flex-1">
              <ChartContainer config={nsConfig} className="aspect-auto h-full w-full">
                <BarChart data={podsByNamespace} margin={{ left: 0, right: 8, top: 4 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="ns" tickLine={false} axisLine={false} />
                  <YAxis tickLine={false} axisLine={false} width={36} allowDecimals={false} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Bar dataKey="running" stackId="a" fill="var(--color-running)" />
                  <Bar dataKey="pending" stackId="a" fill="var(--color-pending)" />
                  <Bar dataKey="failed" stackId="a" fill="var(--color-failed)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>
        </div>

        {/* Informações */}
        <div className="col-span-4 grid min-h-0 grid-rows-2 gap-3">
          <Card size="sm" className="min-h-0">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2"><Box className="size-4" /> Pod</span>
                <Badge className="bg-[var(--chart-2)]/15 text-[var(--chart-2)]">Running</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex min-h-0 flex-col gap-1.5 overflow-hidden">
              <Row k="Nome" v={pod.name} mono />
              <Row k="Namespace" v={pod.namespace} />
              <Row k="Node" v={pod.node} />
              <Row k="IP" v={pod.ip} mono />
              <Row k="Imagem" v={pod.image} mono />
              <Row k="Idade" v={age(now)} />
              <Row k="Restarts / QoS" v="0 · Burstable" />
              <Row k="Requests" v="100m · 128Mi" mono />
              <Row k="Limits" v="500m · 512Mi" mono />
            </CardContent>
          </Card>

          <Card size="sm" className="min-h-0">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Layers className="size-4" /> Cluster</CardTitle>
            </CardHeader>
            <CardContent className="flex min-h-0 flex-col gap-1.5 overflow-hidden">
              <Row k="Kubernetes" v={cluster.k8s} mono />
              <Row k="Runtime / CNI" v={`${cluster.runtime} · ${cluster.cni}`} />
              <Row k="GitOps" v={cluster.gitops} />
              <Separator className="my-1" />
              {nodes.map((n) => (
                <div key={n.name} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono">{n.name}</span>
                    <span className="text-muted-foreground tabular-nums">CPU {n.cpu}% · Mem {n.mem}%</span>
                  </div>
                  <Progress value={n.cpu} />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}
