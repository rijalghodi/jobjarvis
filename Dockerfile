# syntax=docker/dockerfile:1

# ---- frontend ----
FROM node:22-alpine AS web
WORKDIR /web
COPY web/package.json web/pnpm-lock.yaml web/pnpm-workspace.yaml ./
RUN corepack enable && corepack prepare pnpm@12.25.1 --activate \
  && pnpm install --frozen-lockfile
COPY web/ ./
RUN pnpm build

# ---- app ----
FROM python:3.13-slim
WORKDIR /srv

# Tectonic compiles the LaTeX CV. It fetches only the packages a document uses,
# so the image stays small instead of carrying a full TeX Live.
# Debian does not package it, so install the static musl binary from the release.
ARG TARGETARCH
ARG TECTONIC_VERSION=0.17.0
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl \
 && case "$TARGETARCH" in \
      amd64) arch=x86_64 ;; \
      arm64) arch=aarch64 ;; \
      *) echo "unsupported architecture: $TARGETARCH" >&2; exit 1 ;; \
    esac \
 && curl -fsSL -o /tmp/tectonic.tar.gz \
      "https://github.com/tectonic-typesetting/tectonic/releases/download/tectonic%40${TECTONIC_VERSION}/tectonic-${TECTONIC_VERSION}-${arch}-unknown-linux-musl.tar.gz" \
 && tar -xzf /tmp/tectonic.tar.gz -C /usr/local/bin tectonic \
 && rm /tmp/tectonic.tar.gz \
 && apt-get purge -y curl \
 && apt-get autoremove -y \
 && rm -rf /var/lib/apt/lists/* \
 && tectonic --version

# The default CV template bundle: code, not state, so it ships with the image and
# is copied into the data volume on first run.
COPY templates/ ./templates/

# Warm Tectonic's package cache. Cold it downloads ~42MB on first compile, which
# is minutes; warm it renders in under a second. DATA_DIR is a mounted volume and
# would start empty on every fresh container, so the cache is baked in here at a
# path outside it.
#
# Warming compiles the real template's own preamble, so the cached set is exactly
# what the shipped template needs and cannot drift from it.
ENV JOBJARVIS_TECTONIC_CACHE=/srv/tectonic-cache
RUN <<'WARM'
set -eu
mkdir -p /tmp/warm /srv/tectonic-cache
cp -r /srv/templates/resume/default/. /tmp/warm/
cat > /tmp/warm/warm.tex <<'TEX'
\documentclass[11pt,a4paper]{article}
\usepackage{jobjarvis}
\usepackage{graphicx}
\begin{document}Warming the cache.\end{document}
TEX
cd /tmp/warm
XDG_CACHE_HOME=/srv/tectonic-cache HOME=/srv/tectonic-cache \
  tectonic --chatter minimal warm.tex
test -f /tmp/warm/warm.pdf
cd /
rm -rf /tmp/warm
du -sh /srv/tectonic-cache
WARM

COPY pyproject.toml ./
COPY app/ ./app/
RUN pip install --no-cache-dir .

COPY --from=web /web/dist ./web/dist

ENV JOBJARVIS_DATA=/srv/data \
    JOBJARVIS_WEB_DIST=/srv/web/dist \
    JOBJARVIS_TEMPLATE_SOURCE=/srv/templates/resume
VOLUME ["/srv/data"]
EXPOSE 8000

CMD ["jobjarvis", "serve"]
