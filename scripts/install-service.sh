#!/bin/bash

# CCUsage Sync Service Installer

echo "CCUsage Sync Service Installer"
echo "=============================="
echo ""

# Check OS
OS="$(uname -s)"

if [ "$OS" = "Darwin" ]; then
    echo "Installing for macOS..."
    
    # Copy plist to LaunchAgents
    PLIST_SRC="$(dirname "$0")/com.ccusage.monitor.plist"
    PLIST_DEST="$HOME/Library/LaunchAgents/com.ccusage.monitor.plist"
    
    # Create LaunchAgents directory if it doesn't exist
    mkdir -p "$HOME/Library/LaunchAgents"
    
    # Copy plist file
    cp "$PLIST_SRC" "$PLIST_DEST"
    
    # Update paths in plist
    NODE_PATH="$(which node)"
    CCUSAGE_PATH="$(which ccusage-monitor)"
    
    if [ -z "$CCUSAGE_PATH" ]; then
        echo "Error: ccusage-monitor not found in PATH"
        echo "Please run: npm link"
        exit 1
    fi
    
    # Update plist with correct paths
    sed -i '' "s|/usr/local/bin/node|$NODE_PATH|g" "$PLIST_DEST"
    sed -i '' "s|/usr/local/bin/ccusage-monitor|$CCUSAGE_PATH|g" "$PLIST_DEST"
    
    # Load the service
    launchctl load "$PLIST_DEST"
    
    echo "✅ Service installed and started"
    echo ""
    echo "The service will:"
    echo "- Start automatically when you log in"
    echo "- Restart if it crashes"
    echo "- Sync your Claude usage data every minute"
    echo ""
    echo "To check status: launchctl list | grep ccusage"
    echo "To stop: launchctl unload ~/Library/LaunchAgents/com.ccusage.monitor.plist"
    echo "To remove: launchctl unload ~/Library/LaunchAgents/com.ccusage.monitor.plist && rm ~/Library/LaunchAgents/com.ccusage.monitor.plist"
    
elif [ "$OS" = "Linux" ]; then
    echo "Installing for Linux..."
    
    # Create systemd service
    SERVICE_FILE="/etc/systemd/system/ccusage-monitor.service"
    
    if [ "$EUID" -ne 0 ]; then
        echo "Please run with sudo for Linux installation"
        exit 1
    fi
    
    NODE_PATH="$(which node)"
    CCUSAGE_PATH="$(which ccusage-monitor)"
    
    cat > "$SERVICE_FILE" << EOF
[Unit]
Description=CCUsage Sync Service
After=network.target

[Service]
Type=simple
User=$SUDO_USER
ExecStart=$NODE_PATH $CCUSAGE_PATH start
Restart=always
RestartSec=10
StandardOutput=syslog
StandardError=syslog
SyslogIdentifier=ccusage-monitor
Environment="NODE_ENV=production"

[Install]
WantedBy=multi-user.target
EOF
    
    # Reload systemd and start service
    systemctl daemon-reload
    systemctl enable ccusage-monitor
    systemctl start ccusage-monitor
    
    echo "✅ Service installed and started"
    echo ""
    echo "To check status: systemctl status ccusage-monitor"
    echo "To stop: systemctl stop ccusage-monitor"
    echo "To disable: systemctl disable ccusage-monitor"
    
else
    echo "Unsupported OS: $OS"
    echo "Please use PM2 for process management:"
    echo "  npm install -g pm2"
    echo "  pm2 start ecosystem.config.js"
    echo "  pm2 save"
    echo "  pm2 startup"
    exit 1
fi