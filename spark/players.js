const Players = (() => {
  const key = "defi-players-1";
  const create = (name) => ({ name, index: 0, records: [], scores: [] });
  function read(storage) {
    const data = JSON.parse(storage.getItem(key));
    if (
      data?.players?.[data.active] &&
      Array.isArray(data.players) &&
      data.players.every(
        (p) => typeof p?.name === "string" && Array.isArray(p.records) && Array.isArray(p.scores),
      )
    )
      return data;
    const current = storage.getItem("defi-spark-2");
    const old = JSON.parse(current || storage.getItem("defi-spark-1"));
    const guest = create("Guest");
    if (Array.isArray(old?.scores)) {
      guest.scores = old.scores;
      guest.index = old.index || 0;
      if (current && Array.isArray(old.records)) guest.records = old.records;
    }
    return { players: [guest], active: 0, muted: !!old?.muted };
  }
  function validate(name, players = [], editing = -1) {
    if (!/^[a-z][a-z0-9_]{2,15}$/i.test(name))
      return "Use 3–16 letters, digits or underscores. Start with a letter.";
    const compact = name.toLowerCase().replaceAll("_", "");
    const digits = "oizeasgtbg";
    const decoded = compact.replace(/[0-9]/g, (n) => digits[n]);
    const variants = [
      name,
      compact,
      decoded,
      compact.replace(/\d/g, ""),
      decoded.replace(/(.)\1+/g, "$1"),
    ];
    const abuse =
      /(?:nigg[ae]|fagg?ot|^kys$|dumbass|jackass|asswipe|idiot|loser|poop|butthead|^butt$|killurself|killyourself|porn|nazi|hitler|asshole|dickhead|bitch|fuck|shit|cunt)/i;
    if (variants.some((v) => containsProfanity(v) || abuse.test(v)))
      return "Choose a friendly username without offensive language.";
    if (players.some((p, i) => i !== editing && p.name.toLowerCase() === name.toLowerCase()))
      return "That username is already on this device.";
    return "";
  }
  function ranked(players, track = -1) {
    const total = (list) => (track < 0 ? list.reduce((a, n) => a + (n || 0), 0) : list[track] || 0);
    return players
      .map((p, id) => ({ id, name: p.name, points: total(p.records), stars: total(p.scores) }))
      .sort((a, b) => b.points - a.points || b.stars - a.stars || a.id - b.id);
  }
  function record(player, index, points, seconds, stars, charges, switches) {
    const previous = player.records[index] || 0;
    const old = player.runs[index];
    if (points < previous || (points === previous && old && seconds >= old.seconds)) return false;
    player.records[index] = points;
    player.runs[index] = {
      seconds,
      stars,
      charges: charges.map(({ x, y, q }) => ({ x, y, q })),
      switches: [...switches],
    };
    return true;
  }
  return { key, create, read, validate, ranked, record };
})();
if (typeof module !== "undefined") module.exports = Players;
