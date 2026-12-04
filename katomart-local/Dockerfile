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
COPY Katomart-16.8.0-linux-x86_64.AppImage /build/katomart.AppImage
RUN echo "0a792dbd36f6ee4b13ad2fc2bbe621879d57111c282b1613c2551998533e528a  katomart.AppImage" | sha256sum -c - && \
    unsquashfs -no-progress -o "$(python3 appimage_offset.py katomart.AppImage)" -d /app katomart.AppImage && chmod -R a+rX /app
COPY katomart-local/pack.py .
RUN python3 pack.py

FROM runtime
COPY --from=pack /app /opt/kato
RUN apt-get update && apt-get install -y --no-install-recommends xdotool && rm -rf /var/lib/apt/lists/*
COPY katomart-local/adapter.cjs /opt/adapter.cjs
COPY katomart-local/server.cjs /opt/server.cjs
COPY katomart-local/operations.cjs katomart-local/events.cjs /opt/
ENV APPDIR=/opt/kato XDG_RUNTIME_DIR=/tmp/kato LANG=C.UTF-8
USER kato
WORKDIR /home/kato
CMD mkdir -p -m 700 /tmp/kato && exec xvfb-run -a dbus-run-session -- /opt/kato/AppRun --no-sandbox --disable-gpu
