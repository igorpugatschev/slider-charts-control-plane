#!/bin/zsh
set -uo pipefail
state_dir='/Library/Application Support/SliderDiagram-MacFix-PoC'
app_dir=/Applications/SliderDiagram-MacFix-PoC
[[ -d "$state_dir" && ! -L "$state_dir" ]] || exit 1
uid=$(<"$state_dir/uid")
user_home=$(<"$state_dir/user-home")
[[ "$uid" == <-> && "$user_home" == /Users/* && -d "$user_home" ]] || exit 1
label=ru.slider-ai.diagrams
poc_label=ru.slider-ai.diagrams.macfix-poc
failed=0
poc_plist="$user_home/Library/LaunchAgents/$poc_label.plist"
[[ ! -L "$poc_plist" ]] || { print -u2 FOREIGN_POC_PLIST_SYMLINK; exit 1; }
if [[ -e "$poc_plist" ]] && ! /usr/bin/cmp -s "$poc_plist" "$app_dir/$poc_label.plist"; then print -u2 FOREIGN_POC_PLIST_CHANGED; exit 1; fi
if /bin/launchctl print "gui/$uid/$poc_label" >/dev/null 2>&1; then
 actual_program=$(/bin/launchctl print "gui/$uid/$poc_label" | /usr/bin/sed -n 's/^[[:space:]]*program = //p')
 [[ "$actual_program" == "$app_dir/slider-diagram-macos" ]] || { print -u2 FOREIGN_POC_SERVICE_CHANGED; exit 1; }
fi
if /bin/launchctl print "gui/$uid/$poc_label" >/dev/null 2>&1; then /bin/launchctl bootout "gui/$uid/$poc_label" || failed=1; fi
for host in com.microsoft.Powerpoint com.microsoft.Excel; do
 target="$user_home/Library/Containers/$host/Data/Documents/wef/slider.xml"
 if [[ -L "$target" ]]; then print -u2 "ROLLBACK_MANIFEST_SYMLINK:$host"; failed=1; continue; fi
 if [[ -f "$target" ]] && ! /usr/bin/cmp -s "$target" "$app_dir/manifest.xml"; then
  # До записи candidate target может ещё быть неизменённым оригиналом.
  if [[ -f "$state_dir/$host.slider.xml" ]] && /usr/bin/cmp -s "$target" "$state_dir/$host.slider.xml"; then continue; fi
  print -u2 "ROLLBACK_FOREIGN_MANIFEST_REFUSED:$host"; failed=1; continue
 fi
 if [[ -f "$state_dir/$host.slider.xml" ]]; then
  /bin/cp -p "$state_dir/$host.slider.xml" "$target" || failed=1
 elif [[ -f "$state_dir/$host.absent" ]]; then /bin/rm -f "$target" || failed=1
 else failed=1
 fi
done
poc_plist="$user_home/Library/LaunchAgents/$poc_label.plist"
[[ ! -L "$poc_plist" ]] || exit 1
/bin/rm -f "$poc_plist" || failed=1
old_plist="$user_home/Library/LaunchAgents/$label.plist"
if ! /usr/bin/cmp -s "$old_plist" "$state_dir/original-launchagent.plist"; then print -u2 'ROLLBACK_ORIGINAL_AGENT_CHANGED'; failed=1
elif [[ -f "$state_dir/previous-agent-loaded" ]]; then
 if ! /bin/launchctl print "gui/$uid/$label" >/dev/null 2>&1; then /bin/launchctl bootstrap "gui/$uid" "$old_plist" || failed=1; fi
fi
print -r -- "ROLLBACK_EXIT_$failed" > "$state_dir/status"
exit "$failed"
