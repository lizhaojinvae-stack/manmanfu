function openFiles() {
  openForm(
    '导入导出',
    `<p class="muted">备份包含账本、攒钱罐、目标、小荷包、分类、主题、背景图与附件。</p>
    ${action('backup', '导出账本备份', 'primary')}
    ${uploadControl('backup-file', '从备份导入', '.json,application/json')}
    <div id="import-status"></div>`
  );
  $('#backup-file').onchange = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const feedback = $('#import-status');
    try {
      const data = JSON.parse(await file.text());
      validateBackup(data);
      feedback.innerHTML = `<p>备份含 ${data.records.length} 笔收支、${data.goals.length} 个目标和 ${data.pockets.length} 个小荷包。导入会替换当前账本。</p><button class="btn danger" type="button">确认替换并导入</button>`;
      feedback.querySelector('button').onclick = () => {
        try {
          if (!usableStorage) throw Error('本机存储不可用');
          localStorage.setItem(storeKey, JSON.stringify(data));
          state = data;
          activeKey = defaultKey();
          manageKind = 'goal';
          mode = 'deposit';
          pileOffset = 0;
          dialog.close();
          offset = 0;
          pileOffset = 0;
          memo = '';
          navigate('ledger');
          announce('账本已导入');
        } catch {
          feedback.textContent = '保存失败，请检查存储空间。';
        }
      };
    } catch {
      feedback.textContent = '无法读取该文件，请选择慢慢富导出的 JSON 备份。';
    }
  };
}
function validateBackup(data) {
  const validAmount = (n) => Number.isSafeInteger(n) && n >= 0;
  const counts = (notes) => Array.isArray(notes) && notes.length === keys.length && notes.every(validAmount);
  const textField = (value) => value === undefined || typeof value === 'string';
  const validate = (ok) => {
    if (!ok) throw Error('无效的账本备份');
  };
  validate(
    data.version === 1 &&
      counts(data.notes) &&
      Number.isInteger(data.startDay) &&
      data.startDay >= 1 &&
      data.startDay <= 28
  );
  for (const field of ['budgets', 'custom', 'subs', 'order']) {
    const value = data[field];
    validate(
      (!value && field !== 'budgets') || (value && typeof value === 'object' && !Array.isArray(value))
    );
  }
  validate([data.records, data.goals, data.moves].every(Array.isArray));
  validate(Object.values(data.budgets).every(validAmount));
  for (const row of [...data.records, ...data.moves]) {
    validate(
      typeof row.id === 'string' && /^[\w-]+$/.test(row.id) && validDate(row.date) && validAmount(row.amount)
    );
    validate(!row.clock || /^([01]\d|2[0-3]):[0-5]\d$/.test(row.clock));
    validate(
      row.tags === undefined || (Array.isArray(row.tags) && row.tags.every((tag) => typeof tag === 'string'))
    );
    validate([row.note, row.category, row.method, row.sub].every(textField));
    validate(row.autoSource === undefined || ['微信', '支付宝'].includes(row.autoSource));
    validate(!row.image || /^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(row.image));
  }
  validate(
    data.records.every((row) => ['income', 'expense'].includes(row.type) && !!row.category && !!row.method)
  );
  validate(
    data.moves.every(
      (row) => Object.hasOwn(transactionNames, row.type) && (!row.before || counts(row.before))
    )
  );
  validate(
    data.goals.every(
      (goal) =>
        typeof goal.name === 'string' &&
        typeof goal.id === 'string' &&
        validAmount(goal.allocated) &&
        validAmount(goal.target)
    )
  );
  for (const list of [
    data.custom?.income,
    data.custom?.expense,
    data.order?.income,
    data.order?.expense,
    ...Object.values(data.subs || {}),
  ]) {
    validate(
      list === undefined ||
        (Array.isArray(list) && list.every((name) => typeof name === 'string' && name.length > 0))
    );
  }
  validateFunds(data, validate, counts, validAmount);
  validateLook(data, validate);
  validateCategories(data, validate);
}
function downloadFile(content, filename, mime) {
  if (window.PocketFiles) {
    const reader = new FileReader();
    reader.onload = () => window.PocketFiles.save(filename, mime.split(';')[0], reader.result.split(',')[1]);
    reader.onerror = () => announce('读取文件失败');
    reader.readAsDataURL(new Blob([content], { type: mime }));
    return;
  }
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
