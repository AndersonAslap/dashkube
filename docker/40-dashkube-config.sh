#!/bin/sh
# Gera o config.js a partir das variáveis de ambiente (ex.: Downward API do Kubernetes).
cat > /usr/share/nginx/html/config.js <<JS
window.__DASHKUBE__ = {
  clusterName: "${CLUSTER_NAME:-}",
  podName: "${POD_NAME:-$(hostname)}",
  namespace: "${POD_NAMESPACE:-}",
  nodeName: "${NODE_NAME:-}",
  podIp: "${POD_IP:-}",
  image: "${APP_IMAGE:-}",
  version: "${APP_VERSION:-}"
};
JS
