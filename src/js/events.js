function dispatch(button) {
  const name = button.dataset.action;
  const value = button.dataset.value;
  const target = button.dataset.id;
  switch (name) {
    case 'nav':
      return navigate(value);
    case 'theme':
      return openThemes();
    case 'files':
      return openFiles();
    case 'automatic':
      syncPayments();
      return openAutomatic();
    case 'auto-check':
      return inbox.checkNotification();
    case 'auto-inspect':
      return inbox.inspectActive();
    case 'auto-retry':
      return syncPayments();
    case 'auto-dismiss':
      inbox.dismissOverflow();
      return syncPayments();
    case 'auto-reconnect':
      inbox.reconnect();
      return syncPayments();
    case 'backup':
      return downloadFile(JSON.stringify(state), '慢慢富-' + dateKey() + '.json', 'application/json');
    case 'undo-ledger':
      if (dialog.open) dialog.close();
      return confirmAction('撤销最近的存取？', '攒钱罐余额将恢复到这笔操作之前。', '确认撤销', undo);
    case 'mode':
      if (mode !== value) {
        mode = value;
        activeKey = defaultKey(mode);
        pileOffset = 0;
      }
      break;
    case 'manage-kind':
      manageKind = value;
      break;
    case 'pick-fund':
      return showDestinations(button.dataset.scope);
    case 'fund-group':
      return switchGroup(button.dataset.scope, value);
    case 'delete-fund':
      return deleteFund(target);
    case 'save-here':
      mode = 'deposit';
      chooseDestination(target, 'home');
      window.scrollTo(0, 0);
      return;
    case 'pocket-add':
      return openPocket();
    case 'pocket-edit':
      return openPocket(account(keyOf('pocket', target)));
    case 'pocket-in':
    case 'pocket-out':
      return transfer(keyOf('pocket', target), name === 'pocket-in' ? 'allocate' : 'reclaim');
    case 'pocket-ledger':
      return pocketLedger(account(keyOf('pocket', target)));
    case 'pocket-spend':
      editRecord();
      draft.paidFrom = keyOf('pocket', target);
      draft.method = '小荷包 · ' + fundName(draft.paidFrom);
      return drawEntry('top');
    case 'batch-print':
      return openPrintPicker();
    case 'single-print':
      return renderReceipt(
        null,
        printableRows().filter((row) => row.id === target)
      );

    case 'multiply':
      multiplier = Number(value);
      break;
    case 'denom': {
      const index = Number(button.dataset.index);
      const amount = keys[index] * multiplier;
      movement(mode, amount, memo, index, multiplier);
      pileOffset = 0;
      memo = '';
      announce(transactionNames[mode] + ' ' + yuan(amount));
      refreshSavings(mode === 'deposit');
      if (pendingPrize) presentPrize();
      return;
    }
    case 'count':
      return counter.open();
    case 'amount':
      return openAmount();
    case 'sound': {
      toggleSound();

      announce(soundEnabled ? '已开启音效与音乐' : '已关闭音效与音乐');
      break;
    }
    case 'flip':
      return flipPile(1);
    case 'memo':
      return openForm(
        '下一笔存取的备注',
        `<label>备注${textInput('note', memo, '例如：工资、红包')}</label>`,
        '使用备注',
        (data) => {
          memo = data.note.trim();
          return memo ? '备注将在下次存取使用' : '已清空备注';
        }
      );
    case 'undo': {
      announce(undo());
      pileOffset = 0;
      stopSounds();
      break;
    }
    case 'moves':
      return openForm('全部储蓄流水', moveRows([...state.moves].reverse()));
    case 'goal-add':
      return editGoal();
    case 'goal-edit':
      return editGoal(state.goals.find((goal) => goal.id === target));
    case 'allocate':
    case 'reclaim':
      return transfer(keyOf('goal', target), name);
    case 'fill-goal':
      form.elements.amount.value = asInput(Number(value));
      return;
    case 'complete': {
      const goal = state.goals.find((item) => item.id === target);
      return confirmAction(
        '完成购买目标',
        '「' + goal.name + '」已达成。确认后资金继续保留在目标中，仍可取回。',
        '确认完成',
        () => {
          commit((next) => {
            next.goals.find((item) => item.id === target).completed = true;
          });
          return '目标已完成';
        }
      );
    }
    case 'record':
      return editRecord();
    case 'record-edit':
      if (dialog.open) dialog.close();
      return editRecord(state.records.find((row) => row.id === target));
    case 'record-delete':
      return deleteRecordPrompt(target);
    case 'prev':
      offset -= 1;
      resetFilters();
      break;
    case 'next':
      offset += 1;
      resetFilters();
      break;
    case 'day':
      resetFilters();
      ledgerView = 'details';
      pickedDay = value;
      break;
    case 'all-days':
      resetFilters();
      break;
    case 'period':
      return periodSheet();
    case 'budget':
      return openForm(
        '设置本期总预算',
        `<label>金额（元，留空取消预算）${moneyField('amount', asInput(bookData().budget), false)}</label>`,
        '保存预算',
        (data) => {
          const value = data.amount.trim() ? parseMoney(data.amount) : 0;
          const { start } = periodInfo();
          commit((next) => {
            if (value) next.budgets[start] = value;
            else delete next.budgets[start];
          });
          return '本期预算已更新';
        }
      );
    case 'receipt':
      return renderReceipt();
    case 'download':
      return downloadReceipt();
    case 'close':
      dialog.close();
      return;
    case 'reset':
      return confirmAction(
        '开始空白账本？',
        '此浏览器中的储蓄、目标、小荷包、收支和预算记录都会清空。',
        '清空并开始',
        () => {
          commit((next) => {
            Object.assign(next, blank());
          });
          activeKey = 'free';
          manageKind = 'goal';
          window.scrollTo(0, 0);
          page = 'savings';
          resetFilters();
          offset = 0;
          memo = '';
          mode = 'deposit';
          multiplier = 1;
          piled = true;
          pileOffset = 0;
          return '空白账本已建立';
        }
      );
    default:
      return;
  }
  render();
  const selector = value
    ? '[data-action="' + name + '"][data-value="' + value + '"]'
    : '[data-action="' + name + '"]';
  if (document.activeElement === document.body)
    document.querySelector(selector)?.focus({ preventScroll: true });
}
let gesture;
let lastWheel = 0;
function togglePile() {
  if (!$('#canvas .note')) return;
  piled = !piled;
  pileOffset = 0;
  updatePile({ transition: true });
}
main.addEventListener('pointerdown', (event) => {
  const tray = event.target.closest('#canvas');
  if (!tray || !event.isPrimary || event.button !== 0 || event.target.closest('.flip')) return;
  const note = event.target.closest('.note');
  const [dx, dy] = (note?.style.translate || '').split(' ').map(parseFloat);
  gesture = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    dx: dx || 0,
    dy: dy || 0,
    note,
    tray,
    started: performance.now(),
    dragging: false,
    swiping: false,
  };
  tray.setPointerCapture(event.pointerId);
});
main.addEventListener('pointermove', (event) => {
  if (gesture?.id !== event.pointerId) return;
  const { note, tray } = gesture;
  const x = event.clientX - gesture.x;
  const y = event.clientY - gesture.y;
  if (!gesture.dragging && !gesture.swiping) {
    if (Math.hypot(x, y) < 5) return;
    const quickVertical = performance.now() - gesture.started < 250 && Math.abs(y) > Math.abs(x) * 1.3;
    gesture.swiping = piled && (quickVertical || !note);
    gesture.dragging = !!note && !gesture.swiping;
  }
  if (!gesture.dragging) return;
  const bounds = tray.getBoundingClientRect();
  const rect = note.getBoundingClientRect();
  const [tx, ty] = note.style.translate.split(' ').map(parseFloat);
  const left = Math.max(bounds.left - rect.left + (tx || 0) + 2, gesture.dx + x);
  const top = Math.max(bounds.top - rect.top + (ty || 0) + 2, gesture.dy + y);
  const boundedX = Math.min(bounds.right - rect.right + (tx || 0) - 2, left);
  const boundedY = Math.min(bounds.bottom - rect.bottom + (ty || 0) - 25, top);
  note.style.translate = boundedX + 'px ' + boundedY + 'px';
  note.style.zIndex = '80';
});
main.addEventListener('pointerup', (event) => {
  if (gesture?.id !== event.pointerId) return;
  const { x, y, dragging, swiping } = gesture;
  gesture = null;
  if (dragging) return;
  const dy = event.clientY - y;
  if (swiping && Math.abs(dy) > 22) flipPile(dy < 0 ? 1 : -1);
  else if (Math.hypot(event.clientX - x, dy) < 6) togglePile();
});
for (const type of ['pointercancel', 'lostpointercapture']) {
  main.addEventListener(type, (event) => {
    if (gesture?.id === event.pointerId) gesture = null;
  });
}
main.addEventListener(
  'wheel',
  (event) => {
    if (!piled || !event.target.closest('#canvas') || $('#canvas .flip').hidden || !event.deltaY) return;
    event.preventDefault();
    if (performance.now() - lastWheel < 210) return;
    lastWheel = performance.now();
    flipPile(event.deltaY > 0 ? 1 : -1);
  },
  { passive: false }
);
document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (button) {
    try {
      dispatch(button);
    } catch (error) {
      announce(error.message);
    }
  } else if (!event.detail && event.target.closest('.note')) togglePile();
});

window.addEventListener('storage', (event) => {
  if (event.key === storeKey && event.newValue) {
    try {
      const changed = JSON.parse(event.newValue);
      if (changed.version !== 1) return;
      counter.end();
      state = changed;
      state.pockets ||= [];
      if (dialog.open) dialog.close();
      if (entry.open) entry.close();
      render();
      announce('账本已从另一个标签页更新');
    } catch {
      /* Keep the current state if the other tab data was invalid. */
    }
  }
});
