# ---- frontend ----
FROM node:22-alpine AS web
WORKDIR /web
COPY web/package.json web/yarn.lock ./
RUN yarn install --frozen-lockfile
COPY web/ ./
RUN yarn build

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

COPY pyproject.toml ./
COPY app/ ./app/
RUN pip install --no-cache-dir .

COPY --from=web /web/dist ./web/dist

ENV JOBJARVIS_DATA=/srv/data \
    JOBJARVIS_WEB_DIST=/srv/web/dist
VOLUME ["/srv/data"]
EXPOSE 8000

CMD ["jobjarvis", "serve"]
