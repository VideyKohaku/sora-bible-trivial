/* @ds-bundle: {"format":4,"namespace":"Sbt","components":[{"name":"Button"},{"name":"Panel"},{"name":"Icon"},{"name":"RoomCode"},{"name":"TeamChip"},{"name":"BoardTile"},{"name":"TileLegend"},{"name":"StarPath"},{"name":"Timer"},{"name":"AnswerButton"},{"name":"PackDrop"}]} */
(function () {
  var React = window.React, h = React.createElement;
  var ICONS = {"star": "M5 0h2v1h-2zM5 1h2v1h-2zM4 2h4v1h-4zM4 3h4v1h-4zM0 4h12v1h-12zM1 5h10v1h-10zM2 6h8v1h-8zM3 7h6v1h-6zM3 8h6v1h-6zM2 9h3v1h-3zM7 9h3v1h-3zM2 10h2v1h-2zM8 10h2v1h-2zM1 11h2v1h-2zM9 11h2v1h-2z", "question": "M3 0h6v1h-6zM2 1h2v1h-2zM8 1h2v1h-2zM2 2h2v1h-2zM8 2h2v1h-2zM8 3h2v1h-2zM7 4h2v1h-2zM6 5h2v1h-2zM5 6h2v1h-2zM5 7h2v1h-2zM5 9h2v1h-2zM5 10h2v1h-2z", "flag": "M1 0h2v1h-2zM1 1h8v1h-8zM1 2h9v1h-9zM1 3h10v1h-10zM1 4h9v1h-9zM1 5h8v1h-8zM1 6h2v1h-2zM1 7h2v1h-2zM1 8h2v1h-2zM1 9h2v1h-2zM1 10h2v1h-2zM0 11h4v1h-4z", "phone": "M3 0h6v1h-6zM2 1h1v1h-1zM9 1h1v1h-1zM2 2h1v1h-1zM4 2h4v1h-4zM9 2h1v1h-1zM2 3h1v1h-1zM4 3h1v1h-1zM7 3h1v1h-1zM9 3h1v1h-1zM2 4h1v1h-1zM4 4h1v1h-1zM7 4h1v1h-1zM9 4h1v1h-1zM2 5h1v1h-1zM4 5h1v1h-1zM7 5h1v1h-1zM9 5h1v1h-1zM2 6h1v1h-1zM4 6h1v1h-1zM7 6h1v1h-1zM9 6h1v1h-1zM2 7h1v1h-1zM4 7h4v1h-4zM9 7h1v1h-1zM2 8h1v1h-1zM9 8h1v1h-1zM2 9h1v1h-1zM5 9h2v1h-2zM9 9h1v1h-1zM2 10h1v1h-1zM9 10h1v1h-1zM3 11h6v1h-6z", "upload": "M5 0h2v1h-2zM4 1h4v1h-4zM3 2h6v1h-6zM2 3h2v1h-2zM5 3h2v1h-2zM8 3h2v1h-2zM5 4h2v1h-2zM5 5h2v1h-2zM5 6h2v1h-2zM5 7h2v1h-2zM1 9h2v1h-2zM9 9h2v1h-2zM1 10h2v1h-2zM9 10h2v1h-2zM1 11h10v1h-10z", "users": "M3 0h2v1h-2zM2 1h4v1h-4zM8 1h2v1h-2zM2 2h4v1h-4zM7 2h4v1h-4zM3 3h2v1h-2zM7 3h4v1h-4zM8 4h2v1h-2zM1 5h6v1h-6zM0 6h8v1h-8zM9 6h2v1h-2zM0 7h8v1h-8zM9 7h3v1h-3zM0 8h8v1h-8zM9 8h3v1h-3zM8 9h4v1h-4z", "clock": "M3 0h6v1h-6zM2 1h1v1h-1zM9 1h1v1h-1zM1 2h1v1h-1zM5 2h2v1h-2zM10 2h1v1h-1zM0 3h1v1h-1zM5 3h2v1h-2zM11 3h1v1h-1zM0 4h1v1h-1zM5 4h2v1h-2zM11 4h1v1h-1zM0 5h1v1h-1zM5 5h4v1h-4zM11 5h1v1h-1zM0 6h1v1h-1zM5 6h4v1h-4zM11 6h1v1h-1zM0 7h1v1h-1zM11 7h1v1h-1zM0 8h1v1h-1zM11 8h1v1h-1zM1 9h1v1h-1zM10 9h1v1h-1zM2 10h1v1h-1zM9 10h1v1h-1zM3 11h6v1h-6z", "gift": "M3 0h2v1h-2zM7 0h2v1h-2zM2 1h1v1h-1zM5 1h2v1h-2zM9 1h1v1h-1zM2 2h1v1h-1zM5 2h2v1h-2zM9 2h1v1h-1zM0 3h12v1h-12zM0 4h1v1h-1zM5 4h2v1h-2zM11 4h1v1h-1zM0 5h12v1h-12zM1 6h1v1h-1zM5 6h2v1h-2zM10 6h1v1h-1zM1 7h1v1h-1zM5 7h2v1h-2zM10 7h1v1h-1zM1 8h1v1h-1zM5 8h2v1h-2zM10 8h1v1h-1zM1 9h1v1h-1zM5 9h2v1h-2zM10 9h1v1h-1zM1 10h1v1h-1zM5 10h2v1h-2zM10 10h1v1h-1zM1 11h10v1h-10z", "alert": "M5 0h2v1h-2zM4 1h4v1h-4zM4 2h1v1h-1zM7 2h1v1h-1zM3 3h2v1h-2zM7 3h2v1h-2zM3 4h1v1h-1zM5 4h2v1h-2zM8 4h1v1h-1zM2 5h2v1h-2zM5 5h2v1h-2zM8 5h2v1h-2zM2 6h1v1h-1zM5 6h2v1h-2zM9 6h1v1h-1zM1 7h2v1h-2zM5 7h2v1h-2zM9 7h2v1h-2zM1 8h1v1h-1zM10 8h1v1h-1zM0 9h2v1h-2zM5 9h2v1h-2zM10 9h2v1h-2zM0 10h1v1h-1zM11 10h1v1h-1zM0 11h12v1h-12z", "check": "M10 1h2v1h-2zM9 2h2v1h-2zM8 3h2v1h-2zM7 4h2v1h-2zM0 5h2v1h-2zM6 5h2v1h-2zM1 6h2v1h-2zM5 6h2v1h-2zM2 7h4v1h-4zM3 8h2v1h-2z", "cross": "M1 1h2v1h-2zM9 1h2v1h-2zM2 2h2v1h-2zM8 2h2v1h-2zM3 3h2v1h-2zM7 3h2v1h-2zM4 4h4v1h-4zM5 5h2v1h-2zM4 6h4v1h-4zM3 7h2v1h-2zM7 7h2v1h-2zM2 8h2v1h-2zM8 8h2v1h-2zM1 9h2v1h-2zM9 9h2v1h-2z"};
  function cx() { return Array.prototype.filter.call(arguments, Boolean).join(' '); }

  function Icon(p) {
    var size = p.size || 24, d = ICONS[p.name];
    if (!d) return null;
    return h('svg', { className: cx('sbt-icon', p.className), viewBox: '0 0 12 12', width: size, height: size,
      shapeRendering: 'crispEdges', 'aria-hidden': p.title ? undefined : true, role: p.title ? 'img' : undefined },
      p.title ? h('title', null, p.title) : null,
      h('path', { d: d, fill: 'currentColor' }));
  }

  /* A theme pack may swap a glyph: `iconSrc` (a 12×12 pixel image URL) wins over `icon` (a built-in name). */
  function Glyph(p) {
    if (p.src) return h('img', { src: p.src, width: p.size, height: p.size, alt: '', className: cx('sbt-icon', 'sbt-img-glyph', p.className), draggable: false });
    return h(Icon, { name: p.name, size: p.size, className: p.className });
  }

  function Button(p) {
    var variant = p.variant || 'secondary', size = p.size || 'md';
    var rest = Object.assign({}, p); ['variant', 'size', 'icon', 'block', 'className', 'children'].forEach(function (k) { delete rest[k]; });
    return h('button', Object.assign({ type: 'button' }, rest, {
      className: cx('sbt-btn', 'sbt-frame', 'sbt-btn-' + variant, 'sbt-btn-' + size, p.block && 'sbt-btn-block', p.className) }),
      p.icon ? h(Icon, { name: p.icon, size: size === 'lg' ? 24 : 16 }) : null,
      h('span', null, p.children));
  }

  function Panel(p) {
    return h('section', { className: cx('sbt-panel', 'sbt-frame', 'sbt-panel-' + (p.tone || 'plain'), p.className) },
      p.title ? h('header', { className: 'sbt-panel-title' }, p.icon ? h(Icon, { name: p.icon, size: 20 }) : null, h('span', null, p.title)) : null,
      h('div', { className: 'sbt-panel-body' }, p.children));
  }

  function RoomCode(p) {
    var code = String(p.code || '----').toUpperCase();
    return h('div', { className: 'sbt-room sbt-frame' },
      h('div', { className: 'sbt-room-label' }, p.label || 'Mã phòng'),
      h('div', { className: 'sbt-room-code', 'aria-label': code.split('').join(' ') },
        code.split('').map(function (c, i) { return h('span', { key: i, className: 'sbt-room-char' }, c); })),
      p.hint ? h('div', { className: 'sbt-room-hint' }, p.hint) : null);
  }

  /* Team token: the team colour behind the team's avatar (a 16×16 pixel portrait), or its glyph if no avatar yet. */
  function TeamToken(p) {
    var size = p.size || 32;
    return h('span', { className: cx('sbt-token', 'sbt-team-' + p.team, p.className), title: p.name, style: { width: size, height: size, fontSize: Math.round(size * 0.6) } },
      p.avatar ? h('img', { src: p.avatar, alt: p.name || '', width: size, height: size, className: 'sbt-token-img', draggable: false }) : (p.glyph || String(p.team)));
  }

  /* SAMPLE avatars for previews and prototypes only — replace with the generated apostle portraits. */
  var AV_ROWS = ['................', '.....HHHHHH.....', '....HHHHHHHH....', '...HHSSSSSSHH...', '...HSSSSSSSSH...', '...HSEESSEESH...', '...HSSSSSSSSH...',
    '...HBSSKKSSBH...', '....BBSSSSBB....', '....BBBBBBBB....', '.....BBBBBB.....', '...RRRBBBBRRR...', '..RRRRRBBRRRRR..', '.RRRRRRRRRRRRRR.', '.RRRRRRRRRRRRRR.', '.RRRRRRRRRRRRRR.'];
  var AV_PAL = [['#3b2a1e', '#e0b48a', '#f2ead8'], ['#8c8c8c', '#d9a77a', '#8a6a4a'], ['#1c1c22', '#c98e62', '#6f7d4e'], ['#7a3b1f', '#e8c29c', '#5d6b82'], ['#4a3426', '#b97f56', '#c9b48e'], ['#2a2a2a', '#dcb08a', '#9b4a3c']];
  function sampleAvatar(i, beardless) {
    var pal = AV_PAL[(i || 0) % AV_PAL.length], map = { H: pal[0], S: pal[1], R: pal[2], E: '#141a26', K: '#141a26', B: beardless ? pal[1] : pal[0] }, d = '';
    AV_ROWS.forEach(function (row, y) { for (var x = 0; x < 16; x++) { var c = row[x]; if (c !== '.') d += '<rect x="' + x + '" y="' + y + '" width="1" height="1" fill="' + map[c] + '"/>'; } });
    return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">' + d + '</svg>');
  }

  function TeamChip(p) {
    return h('div', { className: cx('sbt-chip', 'sbt-frame', p.active && 'is-active') },
      p.active ? h('span', { className: 'sbt-chip-turn', 'aria-label': 'Đang tới lượt' }) : null,
      h(TeamToken, { team: p.team, glyph: p.glyph, name: p.name, avatar: p.avatar }),
      h('span', { className: 'sbt-chip-text' },
        h('span', { className: 'sbt-chip-name' }, p.name),
        p.motto ? h('span', { className: 'sbt-chip-motto' }, p.motto) : null),
      p.score != null ? h('span', { className: 'sbt-chip-score' }, p.score) : null);
  }

  var TILE_ICON = { start: 'flag', finish: 'star', chance: 'gift', challenge: 'alert', point: 'star', room: 'users', gate: 'question', rest: 'check' };
  var TILE_NAME = { start: 'Xuất phát', finish: 'Đích', chance: 'Cơ hội', challenge: 'Thử thách', point: 'Ô điểm', room: 'Cả phòng', gate: 'Cổng đích', rest: 'Nghỉ chân', normal: 'Ô thường' };
  function teamOf(t) { return typeof t === 'number' ? { team: t } : t; }
  function Pawn(p) {
    var t = p.t;
    return h('span', { className: cx('sbt-pawn', 'sbt-team-' + t.team, p.compact && 'is-compact'), title: t.name },
      h(TeamToken, { team: t.team, avatar: t.avatar, glyph: t.glyph, name: t.name, size: 32 }),
      p.compact ? null : h('span', { className: 'sbt-pawn-name' }, t.name || ('Đội ' + t.team)));
  }
  function BoardTile(p) {
    var kind = p.kind || 'normal', teams = (p.teams || []).map(teamOf);
    var names = teams.map(function (t) { return t.name || ('Đội ' + t.team); }).join(', ');
    var inside = p.pawns === 'inside';
    return h('div', { className: cx('sbt-tile', 'sbt-frame', 'sbt-tile-' + kind, p.highlight && 'is-active', teams.length && 'has-pawns', inside && 'pawns-inside'), title: (p.label || TILE_NAME[kind]) + ' · ô ' + p.index + (names ? ' · ' + names : '') },
      h('span', { className: 'sbt-tile-num' }, p.index),
      p.label ? h('span', { className: cx('sbt-tile-label', p.labelPosition === 'bottom' && 'is-bottom') }, p.label) : null,
      (p.iconSrc || p.icon || TILE_ICON[kind]) ? h(Glyph, { src: p.iconSrc, name: p.icon || TILE_ICON[kind], size: 32, className: 'sbt-tile-icon' }) : null,
      teams.length && inside ? h('span', { className: 'sbt-tile-crowd' },
        teams.slice(0, teams.length > 3 ? 2 : 3).map(function (t) { return h(TeamToken, { key: t.team, team: t.team, avatar: t.avatar, glyph: t.glyph, name: t.name, size: 24 }); }),
        teams.length > 3 ? h('span', { className: 'sbt-tile-more' }, '+' + (teams.length - 2)) : null) : null,
      teams.length && !inside ? h('span', { className: 'sbt-tile-pawns' }, teams.map(function (t) {
        return h(Pawn, { key: t.team, t: t, compact: teams.length > 1 && t.team !== p.activeTeam });
      })) : null);
  }

  var LEGEND = [
    ['start', 'Xuất phát', 'Điểm bắt đầu'], ['point', 'Ô điểm', '+1 đến +3 ngôi sao'], ['chance', 'Cơ hội', 'Rút một thẻ Cơ hội'],
    ['challenge', 'Thử thách', 'Cả đoàn làm, host chấm'], ['room', 'Cả phòng', 'Mọi đoàn cùng tham gia'], ['rest', 'Nghỉ chân', '+1 ngôi sao, không rủi ro'],
    ['gate', 'Cổng đích', 'Thi Câu chung kết'], ['finish', 'Đích', 'Đúng câu chung kết là thắng']];
  /* What each tile means. A native <details>: collapsed it is one line; `full` adds the meaning, `compact` is names only in 2 columns. */
  function TileLegend(p) {
    var full = p.variant !== 'compact', kinds = p.kinds || null;
    var rows = LEGEND.filter(function (r) { return !kinds || kinds.indexOf(r[0]) > -1; });
    return h('details', { className: cx('sbt-legend', 'sbt-frame', full ? 'is-full' : 'is-compact', p.className), open: p.open || undefined },
      h('summary', { className: 'sbt-legend-sum' }, h(Icon, { name: 'question', size: 16 }), h('span', null, p.title || 'Chú thích ô')),
      h('ul', { className: 'sbt-legend-list' }, rows.map(function (r) {
        var icon = r[0] === 'finish' && p.finishIconSrc ? h(Glyph, { src: p.finishIconSrc, size: 16, className: 'sbt-tile-icon' }) : h(Icon, { name: TILE_ICON[r[0]], size: 16, className: 'sbt-tile-icon' });
        return h('li', { key: r[0], className: 'sbt-legend-row' },
          h('span', { className: 'sbt-tile sbt-tile-mini sbt-tile-' + r[0], 'aria-hidden': true }, icon),
          h('span', { className: 'sbt-legend-text' }, h('span', { className: 'sbt-legend-name' }, r[1]), full ? h('span', { className: 'sbt-legend-meaning' }, r[2]) : null));
      })));
  }

  /* Dẫn lối: a glow steps across numbered stars, slowing, and stops on `result` in ~2.5s. */
  function StarPath(p) {
    var count = p.count || 6, result = p.result;
    var g = React.useState(p.glow != null ? p.glow : (result != null && !p.leading ? result : 0)), glow = g[0], setGlow = g[1];
    var r = React.useState(false), running = r[0], setRunning = r[1];
    var onDone = React.useRef(p.onDone); onDone.current = p.onDone;
    React.useEffect(function () {
      if (!p.leading || result == null) { setRunning(false); setGlow(p.glow != null ? p.glow : (result != null ? result : 0)); return; }
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce) { setGlow(result); setRunning(false); onDone.current && onDone.current(result); return; }
      var n = count * 2 + result, base = 40, sq = 0, i, t = 0, timers = [];
      for (i = 0; i < n; i++) sq += i * i;
      var k = ((p.duration || 2500) - base * n) / sq;
      setRunning(true);
      for (i = 0; i < n; i++) {
        t += base + k * i * i;
        (function (i, t) {
          timers.push(setTimeout(function () {
            setGlow((i % count) + 1);
            if (i === n - 1) { setRunning(false); onDone.current && onDone.current(result); }
          }, t));
        })(i, t);
      }
      return function () { timers.forEach(clearTimeout); };
    }, [p.leading, result, count, p.runId]);
    var chosen = !running && result != null && glow === result;
    var stars = [];
    for (var i = 1; i <= count; i++) {
      stars.push(h('span', { key: i, className: cx('sbt-star', 'sbt-frame', glow === i && (chosen ? 'is-chosen' : 'is-glow')) },
        h(Glyph, { src: p.iconSrc, name: p.icon || 'star', size: 36 }), h('span', { className: 'sbt-star-num' }, i)));
    }
    return h('div', { className: cx('sbt-starpath', p.className) },
      h('div', { className: 'sbt-starpath-row', role: 'img', 'aria-label': chosen ? 'Dẫn lối: tiến ' + result + ' ô' : 'Dẫn lối' }, stars),
      p.caption !== false ? h('div', { className: cx('sbt-starpath-caption', chosen && 'is-on'), 'aria-live': 'polite' },
        chosen ? 'Tiến ' + result + ' ô' : running ? 'Đang dẫn lối…' : (p.idleText || 'Người dẫn lối bấm Dẫn lối')) : null);
  }

  function Timer(p) {
    var total = p.total || 30, rem = Math.max(0, Math.min(total, p.remaining != null ? p.remaining : total));
    var segs = p.segments || 12, on = Math.ceil(segs * rem / total), low = rem / total <= 0.25;
    var mm = Math.floor(rem / 60), ss = String(rem % 60).padStart(2, '0');
    return h('div', { className: cx('sbt-timer', low && 'is-low'), role: 'timer', 'aria-label': 'Còn ' + rem + ' giây' },
      h('span', { className: 'sbt-timer-num' }, mm + ':' + ss),
      h('span', { className: 'sbt-timer-track sbt-frame' }, Array.from({ length: segs }, function (_, i) { return h('i', { key: i, className: i < on ? 'on' : '' }); })));
  }

  var ANS_ICON = { correct: 'check', wrong: 'cross' };
  function AnswerButton(p) {
    var state = p.state || 'idle';
    return h('button', { type: 'button', disabled: state === 'disabled' || state === 'correct' || state === 'wrong' || undefined, onClick: p.onClick, 'aria-pressed': state === 'selected',
      className: cx('sbt-answer', 'sbt-frame', 'is-' + state) },
      h('span', { className: 'sbt-answer-key' }, p.letter),
      h('span', { className: 'sbt-answer-text' }, p.children),
      ANS_ICON[state] ? h(Icon, { name: ANS_ICON[state], size: 24, title: state === 'correct' ? 'Đúng' : 'Sai' }) : null);
  }

  function PackDrop(p) {
    var state = p.state || 'empty';
    var title = state === 'ready' ? p.fileName : (p.title || 'Thả file pack vào đây');
    var sub = p.message || (state === 'ready' ? 'Sẵn sàng' : 'JSON hoặc CSV theo mẫu · hoặc bấm để chọn file');
    return h('label', { className: cx('sbt-drop', 'is-' + state) },
      h('input', { type: 'file', accept: p.accept || '.json,.csv', onChange: p.onFile, className: 'sbt-drop-input' }),
      h(Icon, { name: state === 'ready' ? 'check' : state === 'error' ? 'cross' : 'upload', size: 32 }),
      h('span', { className: 'sbt-drop-title' }, title),
      h('span', { className: 'sbt-drop-sub' }, sub));
  }

  window.Sbt = Object.assign(window.Sbt || {}, { Button: Button, Panel: Panel, Icon: Icon, RoomCode: RoomCode, TeamChip: TeamChip, TeamToken: TeamToken,
    BoardTile: BoardTile, TileLegend: TileLegend, Pawn: Pawn, sampleAvatar: sampleAvatar, StarPath: StarPath, Timer: Timer, AnswerButton: AnswerButton, PackDrop: PackDrop, ICONS: ICONS });
})();
