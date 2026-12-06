# dashkube

Dashboard de tela única (sem scroll) com informações do cluster Kubernetes e do pod, feito com React, Tailwind CSS e shadcn/ui.

## Rodando localmente

```bash
npm install
npm run dev
```

## Docker

```bash
docker build -t and3rs0n/dashkube:1.0.0 .
docker run -d --name dashkube -p 3080:80 and3rs0n/dashkube:1.0.0
```

Imagem publicada: `and3rs0n/dashkube:1.0.0`

## Variáveis de ambiente

Lidas na inicialização do container e injetadas em `/config.js`:

| Variável | Origem sugerida no Kubernetes (Downward API) |
|---|---|
| `POD_NAME` | `metadata.name` (padrão: hostname do container) |
| `POD_NAMESPACE` | `metadata.namespace` |
| `NODE_NAME` | `spec.nodeName` |
| `POD_IP` | `status.podIP` |
| `CLUSTER_NAME` | valor fixo |
| `APP_IMAGE` / `APP_VERSION` | valor fixo |

Health check: `GET /healthz`

> Observação: as métricas (CPU/memória, pods por namespace, nodes) ainda são simuladas. Apenas a identificação do pod vem do ambiente real.
