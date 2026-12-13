#!/bin/sh
# Renders the dashboard on your server and brings the images here, over SSH.
# Settings come from config.sh next to this file. Writes "ok" or "fail" to status; the KOReader plugin waits for it.
cd /mnt/us/dashboard || exit 1
export HOME=/mnt/us/ssh
if ! . ./config.sh; then echo "no config.sh" > log.txt; echo fail > status; exit 1; fi
rm -rf new && mkdir new
/mnt/us/koreader/dbclient -y -K 30 -p "${SSH_PORT:-22}" -i "${SSH_KEY:-/mnt/us/ssh/id_dropbear}" "$SSH_USER@$SSH_HOST" \
  "sh ${REMOTE_DIR:-indie-dashboard}/refresh.sh" > new.tar 2> log.txt < /dev/null
if tar -xf new.tar -C new 2>> log.txt && [ -s new/progress-1.png ] && [ -s new/pnl-1.png ] && [ -s new/crm-1.png ]; then
  rm -rf img && mv new img && echo ok > status
else
  echo fail > status
fi
rm -f new.tar
