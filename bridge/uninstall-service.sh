#!/bin/zsh
LABEL="com.study.claude-bridge"
launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
rm -f "$HOME/Library/LaunchAgents/$LABEL.plist"
echo "Claude bridge service removed. Use npm run claude to run it by hand."
