# Runs what tools/image.sh put into release/. Blood, Clang and Chromium are in it because it builds games and takes pictures of them.
FROM debian:trixie-slim
LABEL org.opencontainers.image.source=https://github.com/anything-that-has-blood/bloodstudio org.opencontainers.image.licenses=MIT
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates chromium clang curl fonts-noto-color-emoji git lld nftables openssl tini && rm -rf /var/lib/apt/lists/*
# See start.sh for the others.
RUN useradd --system --home-dir /app app && for n in 1 2 3 4; do useradd --uid "900$n" --no-create-home "work$n" && useradd --uid "901$n" --no-create-home "eyes$n" && usermod --append --groups "work$n,eyes$n" app; done
WORKDIR /app
COPY . .
ENV DATA=/app/data HOME=/app/data/home XDG_CACHE_HOME=/app/data/cache ADDRESS=0.0.0.0 PORT=8090 PATH=/app/data/bin:/app/blood:/usr/local/bin:/usr/bin:/bin CHROME_BIN=/usr/bin/chromium
EXPOSE 8090
VOLUME /app/data
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=4 CMD curl -fsS "http://127.0.0.1:$PORT/health" || exit 1
# Begins as root to hand the volume to the user `app`, and goes on as `app`: see start.sh.
CMD ["/app/start.sh"]
