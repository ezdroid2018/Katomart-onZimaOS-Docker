ARG KT_VERSION=16.8.0
ARG KT_SHA256=0a792dbd36f6ee4b13ad2fc2bbe621879d57111c282b1613c2551998533e528a
FROM denoland/deno:bin-2.9.8@sha256:b507583d3c68ba69f3ed2ce5969ae5b8b70f43421c781279c7aea06435263543 AS js
FROM debian:bookworm-slim AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates xvfb xauth dbus-x11 libgtk-3-0 libnss3 libasound2 libgbm1 \
    libxss1 libsecret-1-0 libnotify4 libx11-xcb1 fonts-liberation libxshmfence1 \
    libdrm2 libxtst6 libxkbfile1 libatomic1 libglu1-mesa && \
    rm -rf /var/lib/apt/lists/* && useradd -m -u 1000 kato

FROM debian:bookworm-slim AS pack
RUN apt-get update && apt-get install -y --no-install-recommends python3 squashfs-tools && rm -rf /var/lib/apt/lists/*
WORKDIR /build
COPY zimaos-poc/appimage_offset.py ./
ARG KT_VERSION
ARG KT_SHA256
COPY Katomart-${KT_VERSION}-linux-x86_64.AppImage /build/katomart.AppImage
RUN set -eu; offset="$(python3 appimage_offset.py --sha256 "$KT_SHA256" katomart.AppImage)"; \
    unsquashfs -no-progress -o "$offset" -d /app katomart.AppImage && chmod -R a+rX /app
COPY katomart-local/pack.py .
RUN python3 pack.py

FROM runtime
COPY --from=pack /app /opt/kato
RUN apt-get update && apt-get install -y --no-install-recommends xdotool && rm -rf /var/lib/apt/lists/*
COPY --from=js /deno /usr/local/bin/deno
ENV PATH="/opt/kato/deps:${PATH}" DENO_NO_UPDATE_CHECK=1
USER kato
RUN /opt/kato/deps/ffmpeg -version && /opt/kato/deps/ffprobe -version && \
    /opt/kato/deps/yt-dlp --version && /opt/kato/deps/rclone version && deno --version
ARG KT_VERSION
ARG KT_SHA256
LABEL org.opencontainers.image.version="${KT_VERSION}" kt.appimage.sha256="${KT_SHA256}"
COPY katomart-local/adapter.cjs /opt/adapter.cjs
COPY katomart-local/server.cjs /opt/server.cjs
COPY katomart-local/operations.cjs katomart-local/events.cjs katomart-local/navigation.cjs /opt/
ENV APPDIR=/opt/kato XDG_RUNTIME_DIR=/tmp/kato LANG=C.UTF-8
WORKDIR /home/kato
CMD mkdir -p -m 700 /tmp/kato && exec xvfb-run -a dbus-run-session -- /opt/kato/AppRun --no-sandbox --disable-gpu
