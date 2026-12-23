// 冒頭の見本：入力に合わせて、一覧の新しい名前をその場で作り直す
(() => {
  const words = document.documentElement.lang === 'ja' ? {
    planned: '変更予定', same: '変更なし', clash: '名前が重複', bad: '使えない文字', done: '変更済み', include: '対象',
    run: n => `名前を変更（${n} 件）`, changed: n => `${n} 件の名前を変更しました。`, undone: '元に戻しました。', ready: n => `変更予定 ${n} 件`,
  } : {
    planned: 'Planned', same: 'No change', clash: 'Name in use', bad: 'Invalid character', done: 'Renamed', include: 'Include',
    run: n => `Change names (${n})`, changed: n => `${n} names changed.`, undone: 'The change was undone.', ready: n => `${n} changes planned`,
  };
  const files = [
    ['IMG_2401', '20261010095940', 'Camera X1'],
    ['IMG_2402', '20261010105957', 'Camera X1'],
    ['IMG_2405', '20261011100308', 'Phone P2'],
    ['IMG_2406', '20261011115633', 'Phone P2'],
    ['P1000018', '20261012082700', 'Camera X1'],
    ['P1000019', '20261012110016', 'Camera X1'],
  ].map(([name, time, model]) => ({ name, time, model, on: true }));

  const form = document.querySelector('.demo');
  const field = name => form.elements[name];
  const body = form.querySelector('tbody');
  const run = form.querySelector('.run');
  const undo = form.querySelector('.undo');
  const said = form.querySelector('.said');
  let before = null; // 実行した後だけ、元の名前を持つ
  let timer;

  const rows = files.map(file => {
    const row = body.insertRow();
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.defaultChecked = true; // form.reset() でも付いたままにする
    box.setAttribute('aria-label', `${words.include}: ${file.name}.jpg`);
    box.addEventListener('change', () => { file.on = box.checked; show(); });
    row.insertCell().append(box);
    return { row, box, cells: [row.insertCell(), row.insertCell(), row.insertCell()] };
  });

  // 名前を「変わる部分かどうか」の付いた断片の並びで返す：[今の名前, 新しい名前]
  function build(file, number) {
    const plain = [[file.name, false]];
    const mode = field('mode').value;
    if (mode === 'add') {
      const at = field('position').value;
      const count = String(number).padStart(3, '0');
      const added = field('what').value === 'text' ? field('text').value : at === 'start' ? `${count}_` : `_${count}`;
      return [plain, at === 'start' ? [[added, true], ...plain] : [...plain, [added, true]]];
    }
    if (mode === 'replace') {
      const find = field('find').value;
      if (!find) return [plain, plain];
      const parts = file.name.split(find);
      const join = text => parts.flatMap((part, i) => i ? [[text, true], [part, false]] : [[part, false]]);
      return [join(find), join(field('with').value)];
    }
    return field('format').value === 'name'
      ? [plain, [[`${file.time}_`, true], ...plain]]
      : [[[file.name, true]], [[`${file.time} ${file.model}`, true]]];
  }

  const text = parts => parts.map(part => part[0]).join('');
  function write(cell, parts) {
    cell.replaceChildren(...parts.filter(part => part[0]).map(([value, changed]) => {
      if (!changed) return value;
      const mark = document.createElement('mark');
      mark.textContent = value;
      return mark;
    }), '.jpg');
  }

  function plan() {
    let number = 0;
    const list = files.map(file => {
      const [now, next] = file.on ? build(file, ++number) : [[[file.name, false]], [[file.name, false]]];
      return { now, next, name: text(next) };
    });
    // Windows は名前の大文字と小文字を区別しない
    const uses = new Map();
    for (const item of list) uses.set(item.name.toLowerCase(), (uses.get(item.name.toLowerCase()) ?? 0) + 1);
    list.forEach((item, i) => {
      item.state = item.name === files[i].name ? 'same'
        : !item.name.trim() || /[\\/:*?"<>|]/.test(item.name) ? 'bad'
        : uses.get(item.name.toLowerCase()) > 1 ? 'clash' : 'planned';
    });
    return list;
  }

  function show() {
    const mode = field('mode').value;
    for (const group of form.querySelectorAll('.fields')) group.hidden = group.dataset.mode !== mode;
    form.querySelector('[data-what]').hidden = field('what').value !== 'text';
    for (const input of form.querySelectorAll('.fields input, .fields select, .tabs input')) input.disabled = !!before;

    const list = plan();
    const count = list.filter(item => item.state === 'planned').length;
    rows.forEach(({ row, box, cells }, i) => {
      box.disabled = !!before;
      if (before) {
        const changed = before[i] !== files[i].name;
        row.className = changed ? 'done' : 'off';
        write(cells[0], [[files[i].name, false]]);
        write(cells[1], [[files[i].name, false]]);
        cells[2].textContent = changed ? words.done : words.same;
        return;
      }
      const { now, next, state } = list[i];
      row.className = state === 'same' ? 'off' : state === 'planned' ? '' : 'bad';
      write(cells[0], now);
      write(cells[1], next);
      cells[2].textContent = words[state];
    });
    run.textContent = words.run(before ? 0 : count);
    run.disabled = !!before || count === 0;
    undo.disabled = !before;
    return count;
  }

  form.addEventListener('input', () => {
    const count = show();
    clearTimeout(timer);
    timer = setTimeout(() => { said.textContent = words.ready(count); }, 600);
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (run.disabled) return;
    const list = plan();
    const names = files.map(file => file.name);
    list.forEach((item, i) => { if (item.state === 'planned') files[i].name = item.name; });
    before = names;
    clearTimeout(timer);
    show();
    said.textContent = words.changed(list.filter(item => item.state === 'planned').length);
    undo.focus();
  });
  undo.addEventListener('click', () => {
    before.forEach((name, i) => { files[i].name = name; });
    before = null;
    show();
    said.textContent = words.undone;
    run.focus();
  });
  form.reset();
  show();
})();
