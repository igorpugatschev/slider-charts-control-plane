#!/bin/zsh
set -euo pipefail
# Эксперимент: отдельная поставка, исходные payload и LaunchAgent не заменяются.
label=ru.slider-ai.diagrams
poc_label=ru.slider-ai.diagrams.macfix-poc
app_dir=/Applications/SliderDiagram-MacFix-PoC
state_dir='/Library/Application Support/SliderDiagram-MacFix-PoC'
[[ ! -e "$app_dir" && ! -L "$app_dir" ]] || { print -u2 'POC_ALREADY_INSTALLED'; exit 1; }
[[ ! -e "$state_dir" && ! -L "$state_dir" ]] || { print -u2 'POC_STATE_EXISTS'; exit 1; }
console_user=$(/usr/bin/stat -f '%Su' /dev/console)
case "$console_user" in ''|root|_mbsetupuser|loginwindow) print -u2 'NO_GUI_USER'; exit 1;; esac
uid=$(/usr/bin/id -u "$console_user")
user_home=$(/usr/bin/dscl . -read "/Users/$console_user" NFSHomeDirectory | /usr/bin/sed 's/^NFSHomeDirectory: //')
[[ -d "$user_home" && ! -L "$user_home" ]] || exit 1
old_plist="$user_home/Library/LaunchAgents/$label.plist"
[[ -f "$old_plist" && ! -L "$old_plist" ]] || { print -u2 'EXPECTED_EXISTING_AGENT_MISSING'; exit 1; }
old_binary=$(/usr/libexec/PlistBuddy -c 'Print :ProgramArguments:0' "$old_plist")
case "$old_binary" in
 /Applications/SliderDiagram/slider-diagram-macos|"$user_home/Library/Application Support/SliderDiagram/diagnostic-server-20261015/slider-diagram-macos") ;;
 *) print -u2 'UNEXPECTED_EXISTING_AGENT'; exit 1;;
esac
if /bin/launchctl print "gui/$uid/$poc_label" >/dev/null 2>&1; then print -u2 'POC_AGENT_ALREADY_LOADED'; exit 1; fi
for host in com.microsoft.Powerpoint com.microsoft.Excel; do
 wef="$user_home/Library/Containers/$host/Data/Documents/wef"
 [[ -d "$wef" && ! -L "$wef" ]] || { print -u2 "PREFLIGHT_TARGET_MISSING:$host"; exit 1; }
 if ! probe=$(/usr/bin/mktemp "$wef/.slider-msfix-probe.XXXXXX"); then
  print -u2 "PREFLIGHT_ACCESS_DENIED:${host}:grant Installer access explicitly; existing service unchanged"
  exit 1
 fi
 if ! print -r -- 'Slider Diagram Mac fix write probe' > "$probe"; then /bin/rm -f "$probe"; exit 1; fi
 /bin/rm -f "$probe"
done
# Все записи разрешены; только теперь создаём backup/state. Bootout здесь отсутствует.
/usr/bin/install -d -m 700 "$state_dir"
print -r -- "$uid" > "$state_dir/uid"
print -r -- "$user_home" > "$state_dir/user-home"
print -r -- "$console_user" > "$state_dir/user"
/bin/cp -p "$old_plist" "$state_dir/original-launchagent.plist"
if /bin/launchctl print "gui/$uid/$label" >/dev/null 2>&1; then /usr/bin/touch "$state_dir/previous-agent-loaded"; fi
for host in com.microsoft.Powerpoint com.microsoft.Excel; do
 manifest="$user_home/Library/Containers/$host/Data/Documents/wef/slider.xml"
 if [[ -L "$manifest" ]]; then print -u2 'SYMLINK_MANIFEST_REFUSED'; exit 1; fi
 if [[ -f "$manifest" ]]; then /bin/cp -p "$manifest" "$state_dir/$host.slider.xml"; else /usr/bin/touch "$state_dir/$host.absent"; fi
done
print -r -- 'PREFLIGHT_AND_BACKUP_READY' > "$state_dir/status"
