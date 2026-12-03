#!/bin/bash
set -e

TARGET_PORT="${PORT:-8080}"
if [ -f /usr/local/tomcat/conf/server.xml ] && [ "$TARGET_PORT" != "8080" ]; then
  sed -i "s/port=\"8080\"/port=\"${TARGET_PORT}\"/g" /usr/local/tomcat/conf/server.xml
fi

python3 /opt/auto_publish_cloud.py &

exec /opt/startup.sh
