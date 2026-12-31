#!/bin/zsh
set -euo pipefail
state_dir='/Library/Application Support/SliderDiagram-MacFix-PoC'
app_dir=/Applications/SliderDiagram-MacFix-PoC
label=ru.slider-ai.diagrams
poc_label=ru.slider-ai.diagrams.macfix-poc
[[ -d "$state_dir" && ! -L "$state_dir" ]] || exit 1
uid=$(<"$state_dir/uid")
user_home=$(<"$state_dir/user-home")
console_user=$(<"$state_dir/user")
[[ "$uid" == <-> && "$user_home" == /Users/* ]] || exit 1
[[ "$(/usr/bin/stat -f '%Su' /dev/console)" == "$console_user" ]] || exit 1
trap 'code=$?; trap - EXIT; if (( code != 0 )); then "$app_dir/rollback" || print -u2 ROLLBACK_INCOMPLETE; fi; exit $code' EXIT
/usr/bin/install -o "$console_user" -g "$(/usr/bin/id -gn "$console_user")" -m 600 /dev/null "$app_dir/server.log"
/usr/bin/codesign --verify --strict "$app_dir/slider-diagram-macos"
/usr/bin/plutil -lint "$app_dir/$poc_label.plist"
# Здесь отсутствуют trust changes и удаление Office caches.
for host in com.microsoft.Powerpoint com.microsoft.Excel; do
 target="$user_home/Library/Containers/$host/Data/Documents/wef/slider.xml"
 [[ ! -L "$target" ]] || { print -u2 FOREIGN_MANIFEST_SYMLINK; exit 1; }
 if [[ -f "$state_dir/$host.slider.xml" ]]; then
  /usr/bin/cmp -s "$target" "$state_dir/$host.slider.xml" || { print -u2 ORIGINAL_MANIFEST_CHANGED; exit 1; }
 elif [[ -f "$state_dir/$host.absent" ]]; then
  [[ ! -e "$target" ]] || { print -u2 ORIGINAL_MANIFEST_CREATED; exit 1; }
 else exit 1
 fi
 stage=$(/usr/bin/mktemp "${target:h}/.slider-msfix-manifest.XXXXXX")
 /usr/bin/install -o "$console_user" -g "$(/usr/bin/id -gn "$console_user")" -m 644 "$app_dir/manifest.xml" "$stage"
 /bin/mv -f "$stage" "$target"
done
poc_plist="$user_home/Library/LaunchAgents/$poc_label.plist"
[[ ! -e "$poc_plist" && ! -L "$poc_plist" ]] || exit 1
/usr/bin/install -o "$console_user" -g "$(/usr/bin/id -gn "$console_user")" -m 644 "$app_dir/$poc_label.plist" "$poc_plist"
/usr/bin/cmp -s "$user_home/Library/LaunchAgents/$label.plist" "$state_dir/original-launchagent.plist" || { print -u2 ORIGINAL_AGENT_CHANGED; exit 1; }
if [[ -f "$state_dir/previous-agent-loaded" ]]; then /bin/launchctl bootout "gui/$uid/$label"; fi
/bin/launchctl bootstrap "gui/$uid" "$poc_plist"
ready=0
for attempt in {1..30}; do
 pid=$(/bin/launchctl print "gui/$uid/$poc_label" | /usr/bin/awk '/^[[:space:]]*pid = /{print $3;exit}')
 if [[ "$pid" == <-> ]] && /usr/sbin/lsof -a -p "$pid" -iTCP:49252 -sTCP:LISTEN -t >/dev/null 2>&1; then
  if /usr/bin/curl --fail --silent --show-error --max-time 2 https://localhost:49252/commands.html -o /dev/null; then ready=1; break; fi
 fi
 /bin/sleep 1
done
(( ready == 1 )) || { print -u2 'CANDIDATE_SERVER_NOT_READY'; exit 1; }
print -r -- "$pid" > "$state_dir/candidate-pid"
print -r -- 'CANDIDATE_READY_DIAGNOSTIC_ONLY' > "$state_dir/status"
trap - EXIT
exit 0
