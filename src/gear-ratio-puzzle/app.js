(() => {
  'use strict';

  const { puzzles, createSession, pathFor } = globalThis.GearPuzzle;
  const session = createSession();
  const byId = (id) => document.getElementById(id);
  const directions = { cw: '時計回り', ccw: '反時計回り' };
  const roles = { input: '入力', idler: '中間', output: '出力' };
  const layouts = { direct: '直接つなぐ', idler: '中間歯車あり' };
  const notes = {
    '01': 'かみ合う歯は同じ数だけ進みます。出力の歯数が多いほど、出力が1回転するのに時間がかかります。',
    '02': '歯車が1回かみ合うごとに、回る向きが反転します。入力から順に矢印をたどってみましょう。',
    '03': '出力の速さは入力の何倍でしょう。入力の歯数を分子、出力の歯数を分母にして、分数を約分してみましょう。',
  };

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function fraction(numerator, denominator) {
    return denominator === 1 ? String(numerator) : numerator + '/' + denominator;
  }

  function makeNavigation() {
    for (const puzzle of puzzles) {
      const tab = element('button', undefined, 'puzzle-tab');
      tab.type = 'button';
      tab.id = 'puzzle-' + puzzle.id;
      tab.append(element('span', puzzle.id, 'num'), element('span', puzzle.title));
      tab.addEventListener('click', () => {
        session.select(puzzle.id);
        showPuzzle();
      });
      byId('puzzle-list').append(tab);
      byId('progress-bars').append(element('i'));
    }
  }

  function showProgress() {
    byId('progress-text').replaceChildren(String(session.solvedCount), element('small', ' / ' + puzzles.length));
    puzzles.forEach((puzzle, index) => {
      const tab = byId('puzzle-' + puzzle.id);
      const solved = session.isSolved(puzzle.id);
      const current = session.current.puzzle.id === puzzle.id;
      if (current) tab.setAttribute('aria-current', 'step');
      else tab.removeAttribute('aria-current');
      tab.setAttribute('aria-label', '課題' + puzzle.id + ' ' + puzzle.title + (solved ? ' クリア済み' : ''));
      tab.querySelector('.num').textContent = solved ? '済' : puzzle.id;
      byId('progress-bars').children[index].classList.toggle('done', solved);
    });
  }

  function makeOptions(key, values, selected) {
    const group = byId(key + '-options');
    const choices = group.querySelector('.choices');
    const legend = group.querySelector('legend');
    legend.querySelector('.fixed')?.remove();
    if (values.length === 1) legend.append(element('small', '固定', 'fixed'));
    choices.replaceChildren();
    for (const value of values) {
      const radio = element('input');
      radio.type = 'radio';
      radio.name = key;
      radio.id = key + '-' + value;
      radio.value = String(value);
      radio.checked = value === selected;
      radio.disabled = values.length === 1;
      const label = element('label', undefined, 'choice');
      label.htmlFor = radio.id;
      const caption = element('span');
      if (key === 'layout') caption.textContent = layouts[value];
      else caption.append(element('b', String(value)), element('small', '歯'));
      radio.addEventListener('change', () => {
        if (!radio.checked) return;
        session.choose({ [key]: value });
        redraw();
        showFeedback();
      });
      label.append(radio, caption);
      choices.append(label);
    }
  }

  function redraw() {
    const { choice } = session.current;
    const train = pathFor(choice);
    globalThis.drawGearTrain(byId('gear-train'), train);
    byId('plot-layout').textContent = choice.layout === 'direct' ? '直接かみ合い' : '中間歯車 1 枚';
    byId('train-description').textContent = train.map((gear) =>
      roles[gear.role] + 'は' + gear.teeth + '歯、' + directions[gear.direction]
    ).join('。') + '。';
    const legend = byId('board-legend');
    legend.replaceChildren();
    for (const gear of train) {
      const item = element('span', undefined, 'legend-item');
      item.append(element('i', undefined, 'role-dot ' + gear.role), element('b', roles[gear.role]),
        element('span', gear.teeth + '歯・' + directions[gear.direction]));
      legend.append(item);
    }
  }

  function showFeedback(resetMessage = '') {
    const { result, choice, puzzle } = session.current;
    const box = byId('feedback');
    const hint = byId('hint');
    hint.open = false;
    hint.hidden = !result;
    box.replaceChildren();
    box.dataset.state = result?.correct ? 'correct' : 'idle';
    if (!result) {
      box.textContent = resetMessage;
      return;
    }
    const speed = fraction(result.numerator, result.denominator);
    const target = fraction(puzzle.target.numerator, puzzle.target.denominator);
    const speedText = result.ratioMatches ? '速さは一致。入力の ' + speed + ' 倍です。'
      : '速さが違います。いまは ' + speed + ' 倍、目標は ' + target + ' 倍です。';
    const reduced = choice.input !== result.numerator;
    const directionText = result.directionMatches ? '向きは一致。' + directions[result.direction] + 'です。'
      : '向きが違います。いまは' + directions[result.direction] + '、目標は' + directions[puzzle.target.direction] + 'です。';
    const title = result.correct
      ? (session.solvedCount === puzzles.length ? '正解！ 全課題クリアです。' : '正解！ 目標に一致しました。')
      : 'もう一度試してみよう';
    box.append(element('strong', title), element('p', speedText), element('p', directionText));
    if (reduced) box.append(element('p', choice.input + '/' + choice.output + ' を約分すると ' + speed + ' です。'));
    byId('hint-text').textContent = notes[puzzle.id];
  }

  function showPuzzle() {
    const { puzzle, choice } = session.current;
    const target = puzzle.target;
    byId('target-speed').replaceChildren('入力の ', element('b', fraction(target.numerator, target.denominator), 'ratio'), ' 倍');
    byId('target-direction').textContent = directions[target.direction];
    makeOptions('input', puzzle.inputs, choice.input);
    makeOptions('output', puzzle.outputs, choice.output);
    makeOptions('layout', puzzle.layouts, choice.layout);
    redraw();
    showFeedback();
    showProgress();
  }

  byId('check').addEventListener('click', () => {
    session.check();
    showFeedback();
    showProgress();
  });
  byId('reset').addEventListener('click', () => {
    session.reset();
    showPuzzle();
    showFeedback('この課題の設定を初期状態に戻しました。');
  });

  makeNavigation();
  showPuzzle();
})();
