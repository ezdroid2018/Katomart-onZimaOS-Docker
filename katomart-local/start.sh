#!/bin/sh
set -eu
umask 077
mkdir -p -m 700 "$XDG_RUNTIME_DIR"
if [ "${1:-}" != session ]; then
    exec xvfb-run -a dbus-run-session -- sh /opt/start.sh session
fi
key=/kt-key/unlock
if [ ! -f "$key" ]; then
    if [ -e "$HOME/.local/share/keyrings/login.keyring" ] || [ -e "$HOME/.kt-check" ]; then
        echo "KT: restaure o volume da chave deste perfil" >&2
        exit 1
    fi
    head -c 48 /dev/urandom | base64 -w0 > "$key"
fi
test "$(wc -c < "$key")" -eq 64
export XDG_CURRENT_DESKTOP=GNOME
gnome-keyring-daemon --unlock --components=secrets < "$key" >/dev/null
exec /opt/kato/AppRun --no-sandbox --disable-gpu --password-store=gnome-libsecret
