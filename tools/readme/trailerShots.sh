# Films the front page's shots of the running game (`trailer.mts` cuts the trailer and the
# two pictures out of them, and draws the story's own films itself). On GitHub's machines, from the branch:
#
#   node tools/playtest/filmOnline.mjs tools/readme/trailerShots.sh <shots>
#
# Each is one of `tools/playtest/feel/moments/`, a picture every 30ms of the game's own
# time, dressed as whoever rides the Bicycle is, handed back at one pixel to the game's own.
set -u
sudo apt-get install -y ffmpeg >/dev/null 2>&1 || { sudo apt-get update >/dev/null 2>&1; sudo apt-get install -y ffmpeg >/dev/null 2>&1; }
shot() {
  node tools/playtest/feel/clip.mjs "$FILM_BUILD" "$FILM_OUT" --moment="$1" --look=red-cap,red-vest,denim-jeans > "$FILM_OUT/$1.log" 2>&1 || echo "FAILED $1: $(tail -3 "$FILM_OUT/$1.log")"
  # The stage is three screen pixels to one of the game's, 40 in from the left of a 1280x720 window.
  ffmpeg -nostdin -loglevel error -y -framerate 100/3 -i "$FILM_OUT/$1/%05d.png" -vf "crop=1200:720:40:0,scale=400:240:flags=neighbor" -c:v libx264rgb -qp 0 "$FILM_OUT/$1.mkv" && rm -r "${FILM_OUT:?}/$1"
}
TEAM=eevee:10,psyduck:11,pidgey:9 MISSIONS=5 WAITS=1500 LASTS=8100 shot dive &
{ shot chase; LASTS=9000 shot chasedOut; } &
{ TEAM=psyduck,eevee MISSIONS=5 shot rideHome; shot ember; shot streetWakes; } &
{ PIECES=0 shot shipOver; shot hunterEyes; shot legendLands; TEAM=psyduck,eevee shot dock; } &
wait
tail -n 3 "$FILM_OUT"/*.log
ls -la "$FILM_OUT"
