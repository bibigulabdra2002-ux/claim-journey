'use strict';

/* ===== Утилиты ===== */
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const pad = (n) => String(n).padStart(2, '0');
const fmtD = (d) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
const fmtDT = (d) => `${fmtD(d)}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
const money = (n) => Math.round(n).toLocaleString('ru-RU') + ' ₸';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function atTime(d, h, m = 0) { const r = new Date(d); r.setHours(h, m, 0, 0); return r; }
function addBD(d, n, h, m = 0) {
  const r = new Date(d);
  let k = 0;
  while (k < n) { r.setDate(r.getDate() + 1); const w = r.getDay(); if (w !== 0 && w !== 6) k++; }
  if (h != null) r.setHours(h, m, 0, 0);
  return r;
}
const calDays = (a, b) => Math.round((atTime(b, 0) - atTime(a, 0)) / 864e5);

/* ===== Вымышленные данные дела ===== */
const CASE = {
  number: 'УБ-2026-000123',
  client: 'Айгерим Сапарова',
  clientShort: 'А. Сапарова',
  firstName: 'Айгерим',
  policy: 'КАСКО-2026-004512',
  type: 'КАСКО',
  channel: 'Колл-центр',
  claimed: 1850000,
  approved: 1620000,
  link: 'track.example.kz/c/7Hk2pQ',
  email: 'a.s•••@mail.kz',
  account: '4417',
  specialist: { name: 'Ерлан Жумабаев', short: 'Е. Жумабаев', phone: '+7 727 300 12 34', hours: 'пн–пт 9:00–18:00' },
  adjuster: 'Марат Ахметов',
  address: 'г. Алматы, ул. Абая, 52',
  missingDocs: 'справка дорожной полиции о ДТП; фото повреждений при дневном свете',
  heirs: [
    { key: 'client', name: 'Айгерим Сапарова', first: 'Айгерим', share: 810000, acc: '4417', label: 'клиенту (наследник, доля 1/2)' },
    { key: 'heir2', name: 'Нурлан Сапаров', first: 'Нурлан', share: 810000, acc: '9034', label: 'Нурлан Сапаров (наследник, доля 1/2)' },
  ],
  bank: { name: 'АО «Банк Пример»', credit: 'КД-55821', sum: 1200000 },
};
const REG = new Date(2026, 10, 23, 9, 40); // пн, 23.11.2026, 09:40

const STAGES = {
  '1': { title: 'Обращение зарегистрировано', desc: 'Мы получили ваше обращение и присвоили номер дела. Сохраните его — он нужен во всех звонках и письмах.', plan: 0 },
  '2': { title: 'Заявка в работе, назначен специалист', desc: 'За вашим делом закреплён персональный специалист — его контакты выше.', plan: 1 },
  '3': { title: 'Проверка документов', desc: 'Проверяем пакет документов, полис и покрытие.', plan: 3 },
  '3а': { title: 'Нужны дополнительные документы', desc: 'Срок приостановлен до получения документов. Загрузите их ниже или пришлите фото в WhatsApp.', plan: 0 },
  '4': { title: 'Осмотр и оценка ущерба', desc: 'Аджастер осмотрит повреждения и оценит ущерб. Не устраняйте повреждения до осмотра.', plan: 3 },
  '5': { title: 'Рассмотрение и решение', desc: 'Решение принято, страховой акт направлен на email.', plan: 2 },
  '5а': { title: 'Отказ в выплате', desc: 'Решение с причиной и порядком обжалования направлено на email. Специалист ответит на вопросы.', plan: 0 },
  '6': { title: 'Выплата направлена получателю', desc: 'Платёжное поручение отправлено. Обычно деньги поступают в течение 1–2 рабочих дней.', plan: 1 },
  '7': { title: 'Выплата осуществлена, дело закрыто', desc: 'Выплата осуществлена. Спасибо, что были с нами!', plan: 0 },
};
const FLOWS = {
  normal: ['1', '2', '3', '4', '5', '6', '7'],
  docs: ['1', '2', '3', '3а', '4', '5', '6', '7'],
  refusal: ['1', '2', '3', '4', '5а'],
};
const SCENARIO_HINT = {
  normal: 'Путь: 1 → 2 → 3 → 4 → 5 → 6 → 7',
  docs: 'Путь: 1 → 2 → 3 → 3а → 4 → 5 → 6 → 7 (срок на этапе 3а приостановлен)',
  refusal: 'Путь: 1 → 2 → 3 → 4 → 5а (мотивированный отказ, резерв снимается)',
};
const RECIPIENT = {
  beneficiary: { label: 'Выгодоприобретатель', hint: 'Нужно: удостоверение личности, IBAN. Оповещение — заявителю; если выгодоприобретатель другое лицо — ему тоже.' },
  heirs: { label: 'Наследники (2)', hint: 'Нужно: свидетельство о смерти, свидетельство о праве на наследство, удостоверение и реквизиты каждого наследника. Выплата по долям 1/2 + 1/2; каждому — отдельное оповещение. Этап 7 закрывается, когда выплачены все доли.' },
  bank: { label: 'Банк-залогодержатель', hint: 'Нужно: письмо банка о сумме задолженности или согласие банка. В банк — 1 200 000 ₸ по кредиту КД-55821, остаток 420 000 ₸ — на счёт клиента. Этап 7 — после зачисления на счёт банка.' },
};
const SHIFT_REASON = {
  '2': 'специалист уточняет данные полиса',
  '3': 'ждём ответ компетентных органов на наш запрос',
  '4': 'осмотр перенесён по согласованию сторон',
  '5': 'требуется дополнительная проверка расчёта',
  '6': 'банк получателя запросил уточнение реквизитов',
};
const SHIFT_BD = 2;

const MEMOS = [
  { id: 'm1', title: 'Что делать при страховом случае', when: () => true, items: [
    'Позаботьтесь о безопасности; при угрозе жизни звоните 112.',
    'Сообщите в компанию в срок, указанный в договоре.',
    'Не устраняйте повреждения до осмотра, сфотографируйте их.',
    'Получите справки компетентных органов (полиция, МЧС и т. п.).',
    'Сохраните номер дела — он нужен во всех обращениях.',
  ] },
  { id: 'm2', title: 'Как следить за заявкой', when: () => true, items: [
    'Откройте ссылку из SMS — здесь видна шкала этапов и сроки.',
    'При каждой смене этапа придёт сообщение.',
    'У вас есть персональный специалист — имя и телефон вверху.',
    'Документы можно загрузить по ссылке или прислать фото в WhatsApp.',
    'О выплате будет два оповещения: деньги отправлены и выплата осуществлена.',
  ] },
  { id: 'm3', title: 'Документы для выплаты', when: () => reached('3а'), items: () => {
    const base = ['Заявление', 'Удостоверение личности', 'Полис', 'Документы компетентных органов', 'Правоустанавливающие документы на имущество', 'IBAN для выплаты'];
    if (S.recipient === 'heirs') base.push('Наследникам: свидетельство о смерти, свидетельство о праве на наследство, удостоверение и реквизиты каждого наследника');
    if (S.recipient === 'bank') base.push('Имущество в залоге: письмо банка о сумме задолженности или согласие банка на выплату');
    return base;
  } },
  { id: 'm4', title: 'Если вы не согласны с решением', when: () => reached('5а'), items: [
    'Причина отказа указана в письме на email.',
    'Позвоните специалисту — он объяснит решение.',
    'Направьте письменную претензию в компанию.',
    'Обратитесь к страховому омбудсману, в АРРФР или в суд.',
  ] },
];

/* ===== Состояние ===== */
let S;
function freshState() {
  return {
    scenario: 'normal', recipient: 'beneficiary', idx: 0,
    history: [], shifts: {}, messages: [], journal: [], uploads: [],
    rating: null, reserveDelay: false, inspection: null, reportDate: null,
  };
}
const flow = () => FLOWS[S.scenario];
const curId = () => flow()[S.idx];
const curEntry = () => S.history[S.history.length - 1];
const reached = (id) => S.history.some((h) => h.id === id);
const dateOf = (id) => (S.history.find((h) => h.id === id) || {}).date;
const now = () => curEntry().date;

function log(date, text, sig = false) { S.journal.push({ date, text, sig }); }

function sendSet(date, stageLabel, to, sms, wa, attach = []) {
  S.messages.push({ ch: 'sms', to: to.key, date, text: sms });
  S.messages.push({ ch: 'wa', to: to.key, date, text: wa });
  S.messages.push({ ch: 'email', to: to.key, date, subj: `Дело ${CASE.number}: ${stageLabel}`, text: wa, attach });
  log(date, `Отправлено ${to.label}: SMS, WhatsApp, Email — доставлено`);
}
const CLIENT = { key: 'client', label: 'клиенту' };

/* Плановый срок текущего этапа (видит клиент) */
function deadline(id, entered) {
  const sh = S.shifts[id] || 0;
  if (id === '4') return S.inspection;
  if (id === '3а' || id === '5а' || id === '7' || id === '1') return null;
  return addBD(entered, STAGES[id].plan + sh, 18, 0);
}

function nextDate(prevId, newId, prevDate) {
  const sh = S.shifts[prevId] || 0;
  switch (newId) {
    case '2': return atTime(prevDate, 13, 30);
    case '3': return addBD(prevDate, 1 + sh, 10, 0);
    case '3а': return addBD(prevDate, 1 + sh, 15, 0);
    case '4': return addBD(prevDate, (prevId === '3а' ? 3 : 1) + sh, 10, 0);
    case '5':
    case '5а':
      S.reportDate = addBD(S.inspection, 4, 16, 0);
      return addBD(S.reportDate, 1, 12, 0);
    case '6': return addBD(prevDate, 1 + sh, 11, 0);
    case '7': return addBD(prevDate, 1 + sh, 15, 0);
  }
  return prevDate;
}

/* Вход в этап: внутренние шаги, журнал, оповещения */
function enterStage(id, date) {
  S.history.push({ id, date });
  const st = STAGES[id];
  log(date, `Этап ${id}: «${st.title}»`);
  const num = CASE.number;
  const sp = CASE.specialist;

  switch (id) {
    case '1':
      log(date, `Извещение зарегистрировано, присвоен номер ${num}. Канал: ${CASE.channel}, заявлено ${money(CASE.claimed)}`);
      sendSet(date, st.title, CLIENT,
        `Обращение ${num} принято. Статус: ${CASE.link}`,
        `Здравствуйте, ${CASE.firstName}! Ваше обращение по полису ${CASE.policy} зарегистрировано, номер дела ${num}. В течение рабочего дня за вами закрепят специалиста. Следить за заявкой: ${CASE.link}.`,
        ['Памятка «Что делать при страховом случае»', 'Памятка «Как следить за заявкой»']);
      break;
    case '2': {
      log(atTime(date, 11, 0), `Распределено сотруднику: ${sp.name} (через 1 ч 20 мин, норматив 2 раб. ч)`);
      log(date, 'Взято в работу, первый контакт с клиентом (через 2 ч 30 мин, норматив 4 раб. ч)');
      if (!S.reserveDelay) log(atTime(date, 16, 0), `Создан резерв (РЗНУ): ${money(CASE.claimed)}`);
      else {
        log(addBD(REG, 1, 9, 40), `Сигнал руководителю и актуарию: резерв (РЗНУ) по делу ${num} не создан в срок (норматив 1 раб. день)`, true);
        log(addBD(REG, 3, 12, 0), `Резерв (РЗНУ) создан с опозданием: ${money(CASE.claimed)} (3 раб. дня)`, true);
      }
      const d3 = addBD(date, 1 + STAGES['3'].plan);
      sendSet(date, st.title, CLIENT,
        `${num}: ваш специалист ${sp.name}, ${sp.phone}`,
        `Вашей заявкой ${num} занимается ${sp.name}, тел. ${sp.phone}, рабочее время ${sp.hours}. Следующий шаг — проверка документов до ${fmtD(d3)}.`);
      break;
    }
    case '3': {
      const d = deadline('3', date);
      sendSet(date, st.title, CLIENT,
        `${num}: документы на проверке до ${fmtD(d)}`,
        `Мы получили ваши документы по делу ${num} и проверим их до ${fmtD(d)}. Если что-то понадобится — напишем сразу.`);
      break;
    }
    case '3а':
      log(date, `Запрошены документы: ${CASE.missingDocs}. Срок приостановлен, напоминание — раз в 3 дня`);
      sendSet(date, st.title, CLIENT,
        `${num}: нужны документы, подробнее: ${CASE.link}`,
        `Чтобы продолжить рассмотрение дела ${num}, нужны: ${CASE.missingDocs}. Загрузите их по ссылке ${CASE.link} или пришлите фото в этот чат. Срок продолжится после их получения.`,
        ['Запрос документов.pdf', 'Памятка «Документы для выплаты»']);
      break;
    case '4':
      S.inspection = addBD(date, 2, 11, 0);
      log(date, `Назначен осмотр: ${fmtDT(S.inspection)}, ${CASE.address}. Аджастер: ${CASE.adjuster}`);
      sendSet(date, st.title, CLIENT,
        `${num}: осмотр ${fmtD(S.inspection)} в 11:00, ${CASE.address}`,
        `Осмотр по делу ${num} назначен на ${fmtD(S.inspection)} в 11:00, адрес: ${CASE.address}. Приедет ${CASE.adjuster}. Неудобно? Ответьте на это сообщение — перенесём.`);
      break;
    case '5':
    case '5а': {
      log(S.reportDate, `Отчёт аджастера сдан (4 раб. дня с осмотра), оценка ущерба ${money(CASE.approved)}`);
      if (id === '5') {
        log(atTime(S.reportDate, 17, 0), `Резерв скорректирован по отчёту: ${money(CASE.claimed)} → ${money(CASE.approved)}`);
        log(date, `Получатель выплаты зафиксирован: ${RECIPIENT[S.recipient].label}. Страховой акт сформирован`);
        sendSet(date, st.title, CLIENT,
          `${num}: решение принято, к выплате ${money(CASE.approved)}`,
          `По делу ${num} принято решение о выплате ${money(CASE.approved)}. Страховой акт отправлен на ${CASE.email}. Деньги направим до ${fmtD(addBD(date, 2))}.`,
          ['Страховой акт.pdf']);
      } else {
        log(date, 'Мотивированный отказ: повреждения не относятся к заявленному событию (п. 7.2 правил). Резерв снят');
        sendSet(date, st.title, CLIENT,
          `${num}: решение направлено на ${CASE.email}`,
          `По делу ${num} в выплате отказано. Причина и порядок обжалования — в письме на ${CASE.email}. Ваш специалист ${sp.name}, ${sp.phone}, ответит на вопросы.`,
          ['Решение об отказе.pdf', 'Памятка «Если вы не согласны с решением»']);
      }
      break;
    }
    case '6': {
      const d = fmtD(date);
      if (S.recipient === 'beneficiary') {
        log(date, `Платёжное поручение: ${money(CASE.approved)} выгодоприобретателю, счёт *${CASE.account}`);
        sendSet(date, st.title, CLIENT,
          `${num}: ${money(CASE.approved)} направлены на счёт *${CASE.account}`,
          `Выплата по делу ${num} в размере ${money(CASE.approved)} направлена ${d} на счёт *${CASE.account}. Обычно деньги поступают в течение 1–2 рабочих дней.`,
          ['Платёжное подтверждение.pdf']);
      } else if (S.recipient === 'heirs') {
        CASE.heirs.forEach((h) => {
          log(date, `Платёжное поручение: ${money(h.share)} наследнику ${h.name}, счёт *${h.acc}`);
          sendSet(date, st.title, { key: h.key, label: h.label },
            `${num}: ваша доля ${money(h.share)} направлена на счёт *${h.acc}`,
            `${h.first}, примите наши соболезнования. По делу ${num} ваша доля согласно свидетельству о праве на наследство — ${money(h.share)}, она направлена ${d} на счёт *${h.acc}. Обычно деньги поступают в течение 1–2 рабочих дней.`,
            ['Платёжное подтверждение.pdf']);
        });
      } else {
        const b = CASE.bank;
        const rest = CASE.approved - b.sum;
        log(date, `Платёжные поручения: ${money(b.sum)} в ${b.name} по кредиту ${b.credit}; остаток ${money(rest)} клиенту, счёт *${CASE.account}`);
        sendSet(date, st.title, CLIENT,
          `${num}: ${money(b.sum)} перечислены в ${b.name} по кредиту ${b.credit}`,
          `По делу ${num} выплата ${money(b.sum)} перечислена ${d} в ${b.name} — выгодоприобретателю по договору страхования, в счёт кредита ${b.credit}. Остаток ${money(rest)} направлен на ваш счёт *${CASE.account}. Подтверждение зачисления можно запросить в банке.`,
          ['Платёжное подтверждение.pdf']);
      }
      break;
    }
    case '7': {
      log(date, 'Деньги списаны со счёта компании, резерв закрыт. Дело закрыто');
      const ask = 'Оцените, пожалуйста, нашу работу от 1 до 5 — просто ответьте цифрой.';
      if (S.recipient === 'heirs') {
        CASE.heirs.forEach((h) => sendSet(date, st.title, { key: h.key, label: h.label },
          `${num}: выплата ${money(h.share)} осуществлена. Спасибо!`,
          `Выплата по делу ${num} осуществлена, дело закрыто. ${ask}`));
      } else {
        sendSet(date, st.title, CLIENT,
          `${num}: выплата ${money(CASE.approved)} осуществлена. Спасибо!`,
          `Выплата по делу ${num} осуществлена, дело закрыто. ${ask}`,
          ['Платёжное подтверждение.pdf']);
      }
      break;
    }
  }
}

/* ===== Действия ===== */
function reset() {
  S = freshState();
  enterStage('1', REG);
  render();
}
function nextStage() {
  const f = flow();
  if (S.idx >= f.length - 1) return;
  const prev = curEntry();
  const id = f[S.idx + 1];
  S.idx += 1;
  enterStage(id, nextDate(prev.id, id, prev.date));
  render();
}
function shiftDeadline() {
  const id = curId();
  if (!SHIFT_REASON[id]) return;
  S.shifts[id] = (S.shifts[id] || 0) + SHIFT_BD;
  if (id === '4') S.inspection = addBD(S.inspection, SHIFT_BD, 11, 0);
  const nd = deadline(id, curEntry().date);
  const reason = SHIFT_REASON[id];
  const t = new Date(curEntry().date.getTime() + 60 * 60 * 1000);
  log(t, `Срок этапа ${id} сдвинут на ${SHIFT_BD} раб. дня: ${reason}. Новый срок ${fmtD(nd)}`);
  sendSet(t, 'новый срок', CLIENT,
    `${CASE.number}: новый срок ${fmtD(nd)}, подробнее: ${CASE.link}`,
    `По делу ${CASE.number} этап «${STAGES[id].title}» займёт больше времени: ${reason}. Новый срок — ${fmtD(nd)}. Приносим извинения за ожидание.`);
  render();
}

/* ===== Контрольные точки руководителя ===== */
const ST_LABEL = { ok: 'В срок', warn: 'Под угрозой', bad: 'Просрочено', wait: 'Идёт отсчёт', na: 'Не наступило' };
function checkpoints() {
  const r2 = reached('2');
  const decided = reached('5') || reached('5а');
  const cps = [];
  cps.push({ key: 'dist', title: 'Распределено сотруднику', norm: '2 раб. часа от регистрации · нач. отдела',
    st: r2 ? 'ok' : 'wait', val: r2 ? `${fmtDT(atTime(dateOf('2'), 11, 0))} · ${CASE.specialist.short} · 1 ч 20 мин` : 'Ожидается распределение' });
  cps.push({ key: 'take', title: 'Взято в работу', norm: '4 раб. часа от распределения · урегулировщик',
    st: r2 ? 'ok' : 'na', val: r2 ? `${fmtDT(dateOf('2'))} · 2 ч 30 мин · первый контакт` : 'После распределения' });

  let res;
  if (S.reserveDelay) {
    if (!r2) res = { st: 'warn', val: 'Не создан · осталось меньше 25% срока' };
    else {
      const late = addBD(REG, 3, 12, 0);
      res = now() < late
        ? { st: 'bad', val: 'Не создан · норматив 1 раб. день истёк' }
        : { st: 'bad', val: `Создан с опозданием ${fmtD(late)} (3 раб. дня) · ${money(CASE.claimed)}` };
    }
  } else if (r2) res = { st: 'ok', val: `${fmtD(dateOf('2'))} · ${money(CASE.claimed)} · 0 раб. дней` };
  else res = { st: 'wait', val: 'Ожидается создание' };
  cps.push({ key: 'reserve', title: 'Создан резерв (РЗНУ)', norm: '1 раб. день от регистрации · урегулировщик + актуарий', ...res });

  let rep;
  if (decided) rep = { st: 'ok', val: `Сдан ${fmtD(S.reportDate)} · 4 раб. дня · ${CASE.adjuster} · оценка ${money(CASE.approved)}` };
  else if (reached('4')) rep = { st: 'wait', val: `Осмотр ${fmtDT(S.inspection)} · сдать до ${fmtD(addBD(S.inspection, 5))}` };
  else rep = { st: 'na', val: 'Осмотр ещё не назначен' };
  cps.push({ key: 'report', title: 'Отчёт аджастера', norm: '5 раб. дней от даты осмотра · аджастер', ...rep });

  let corr;
  if (reached('5')) corr = { st: 'ok', val: `${fmtD(S.reportDate)} · ${money(CASE.claimed)} → ${money(CASE.approved)}` };
  else if (reached('5а')) corr = { st: 'ok', val: `Резерв снят ${fmtD(dateOf('5а'))} (отказ)` };
  else corr = { st: 'na', val: 'После отчёта аджастера' };
  cps.push({ key: 'corr', title: 'Резерв скорректирован по отчёту', norm: '1 раб. день от отчёта · урегулировщик', ...corr });
  return cps;
}
function currentReserve() {
  if (reached('7') || reached('5а')) return 0;
  if (reached('5')) return CASE.approved;
  if (reached('2') && !S.reserveDelay) return CASE.claimed;
  if (S.reserveDelay && reached('2') && now() >= addBD(REG, 3, 12, 0)) return CASE.claimed;
  return 0;
}

/* ===== Рендер: телефон клиента ===== */
function renderClient() {
  const id = curId();
  $('#caseNumber').textContent = CASE.number;
  $('#cNumber').textContent = CASE.number;
  $('#cPolicy').textContent = `полис ${CASE.policy}`;
  const cur = $('#cCurrent');
  cur.textContent = `Этап ${id}: ${STAGES[id].title}`;
  cur.className = 'current-stage' + (id === '7' ? ' closed' : id === '5а' ? ' refused' : id === '3а' ? ' paused' : '');

  const sp = CASE.specialist;
  $('#cSpecialist').innerHTML = reached('2')
    ? `<div class="avatar">ЕЖ</div><div><div><b>${esc(sp.name)}</b> · ваш специалист</div><div class="small"><a href="tel:${sp.phone.replace(/\s/g, '')}">${esc(sp.phone)}</a> · ${esc(sp.hours)}</div></div>`
    : `<div class="avatar">?</div><div class="small muted">Специалиста закрепят в течение рабочего дня. До этого: колл-центр +7 727 300 00 00</div>`;

  // Шкала этапов
  const f = flow();
  let cursor = deadline(id, curEntry().date) || curEntry().date;
  const items = f.map((sid, i) => {
    const st = STAGES[sid];
    let cls, date, desc = '';
    if (i < S.idx) { cls = 'done'; date = `Выполнено ${fmtD(dateOf(sid))}`; }
    else if (i === S.idx) {
      cls = 'current' + (sid === '3а' ? ' paused' : sid === '5а' ? ' refused' : '');
      const dl = deadline(sid, curEntry().date);
      if (sid === '4') date = `Осмотр ${fmtD(S.inspection)} в 11:00 · ${CASE.address}`;
      else if (sid === '3а') date = `С ${fmtD(curEntry().date)} · срок приостановлен`;
      else if (dl) date = `С ${fmtD(curEntry().date)} · срок до ${fmtD(dl)}${S.shifts[sid] ? ' (срок сдвинут)' : ''}`;
      else date = fmtD(curEntry().date);
      desc = st.desc;
    } else {
      cls = 'future';
      cursor = addBD(cursor, Math.max(1, st.plan));
      date = sid === '3а' ? 'Пауза до получения документов' : `Ориентировочно до ${fmtD(cursor)}`;
    }
    const mark = cls.startsWith('done') ? '✓' : '';
    return `<li class="${cls}"><span class="dot">${mark}</span><div class="t-title">${sid}. ${esc(st.title)}</div><div class="t-date">${esc(date)}</div>${desc ? `<div class="t-desc">${esc(desc)}</div>` : ''}</li>`;
  });
  $('#cTimeline').innerHTML = items.join('');

  $('#cUploaded').innerHTML = S.uploads.map((u) => `<li>${esc(u.name)} · ${fmtD(u.date)}</li>`).join('');

  // Оценка
  const showRating = id === '7';
  $('#cRating').hidden = !showRating;
  if (showRating) {
    $('#cStars').innerHTML = [1, 2, 3, 4, 5].map((n) => `<button data-star="${n}" class="${S.rating === n ? 'on' : ''}" aria-label="Оценка ${n}">${n}</button>`).join('');
    $('#cRatingNote').textContent = S.rating ? 'Спасибо за оценку!' : '1 — плохо, 5 — отлично';
  }

  // Памятки
  $('#cMemos').innerHTML = '<div class="upload-title" style="margin-top:12px">Памятки</div>' + MEMOS.filter((m) => m.when()).map((m) => {
    const list = typeof m.items === 'function' ? m.items() : m.items;
    return `<details><summary>${esc(m.title)}</summary><ul>${list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>`;
  }).join('');

  // Сообщения клиенту
  const mine = S.messages.filter((m) => m.to === 'client' || m.fromClient).slice().reverse();
  const byCh = (ch) => mine.filter((m) => m.ch === ch);
  const box = (list, ch) => list.length ? list.map((m) => `
    <div class="msg"${m.fromClient ? ' style="align-self:flex-end;background:var(--accent-soft)"' : ''}>
      <div class="msg-meta"><span>${m.fromClient ? 'Вы' : ch === 'email' ? 'claims@insurer.example' : 'Страховая компания'}</span><span>${fmtDT(m.date)}</span></div>
      ${m.subj ? `<div class="msg-subj">${esc(m.subj)}</div>` : ''}
      <div>${esc(m.text)}</div>
      ${(m.attach || []).map((a) => `<span class="attach">📎 ${esc(a)}</span>`).join('')}
    </div>`).join('') : '<div class="empty">Сообщений пока нет</div>';
  $('#cSms').innerHTML = box(byCh('sms'), 'sms');
  $('#cWa').innerHTML = box(byCh('wa'), 'wa');
  $('#cEmail').innerHTML = box(byCh('email'), 'email');
  $('#cntSms').textContent = byCh('sms').length || '';
  $('#cntWa').textContent = byCh('wa').length || '';
  $('#cntEmail').textContent = byCh('email').length || '';
}

/* ===== Рендер: пульт сотрудника ===== */
function renderStaff() {
  const id = curId();
  const f = flow();
  const scenarioLocked = S.idx >= 3;
  const recipientLocked = reached('5') || reached('5а');
  $$('#sScenario button').forEach((b) => { b.classList.toggle('on', b.dataset.v === S.scenario); b.disabled = scenarioLocked && b.dataset.v !== S.scenario; });
  $$('#sRecipient button').forEach((b) => { b.classList.toggle('on', b.dataset.v === S.recipient); b.disabled = recipientLocked && b.dataset.v !== S.recipient; });
  $('#sScenarioHint').textContent = SCENARIO_HINT[S.scenario] + (scenarioLocked ? ' · зафиксирован после проверки документов' : '');
  $('#sRecipientHint').textContent = RECIPIENT[S.recipient].hint + (recipientLocked ? ' · зафиксирован в решении' : ' · фиксируется до решения о выплате');

  const nextId = f[S.idx + 1];
  const dl = deadline(id, curEntry().date);
  $('#sNow').innerHTML = `<div><b>Сейчас:</b> ${id}. ${esc(STAGES[id].title)}</div>
    <div class="small muted">С ${fmtDT(curEntry().date)}${dl ? ` · срок до ${fmtD(dl)}` : ''}</div>
    <div class="small" style="margin-top:4px">${nextId ? `<b>Далее:</b> ${nextId}. ${esc(STAGES[nextId].title)}` : '<b>Дело закрыто.</b> Нажмите «Начать заново», чтобы пройти другой сценарий.'}</div>`;
  $('#btnNext').disabled = !nextId;
  $('#btnNext').textContent = nextId ? 'Следующий этап →' : 'Дело закрыто';
  $('#btnShift').disabled = !SHIFT_REASON[id];

  $('#sJournal').innerHTML = S.journal.slice().sort((a, b) => b.date - a.date).map((j) =>
    `<li class="${j.sig ? 'sig' : ''}"><div class="j-time">${fmtDT(j.date)}</div>${esc(j.text)}</li>`).join('');
}

/* ===== Рендер: контроль руководителя ===== */
function pill(st) { return `<span class="pill ${st}">${ST_LABEL[st]}</span>`; }
function light(st) { return `<span class="light ${st}"></span>${ST_LABEL[st]}`; }

function renderManager() {
  const cps = checkpoints();
  $('#mReserveDelay').checked = S.reserveDelay;
  $('#mReserveDelay').disabled = reached('2');
  $('#mReserveDelay').parentElement.title = reached('2') ? 'Включается до этапа 2 — нажмите «Начать заново»' : '';
  $('#mCheckpoints').innerHTML = cps.map((c) => `
    <div class="cp"><div class="cp-title">${esc(c.title)}</div><div class="cp-norm">${esc(c.norm)}</div>
    ${pill(c.st)}<div class="cp-val">${esc(c.val)}</div></div>`).join('');
  const sig = [];
  const res = cps.find((c) => c.key === 'reserve');
  if (res.st === 'bad') sig.push(`⚠ Сигнал руководителю и актуарию: резерв (РЗНУ) по делу ${CASE.number} не создан в срок (норматив 1 раб. день). Исполнитель: ${CASE.specialist.short}.`);
  if (res.st === 'warn') sig.push(`⏳ Резерв по делу ${CASE.number} под угрозой просрочки: осталось меньше 25% срока.`);
  $('#mSignals').innerHTML = sig.map((s) => `<div class="signal">${esc(s)}</div>`).join('');
  renderReports(cps);
}

/* Вымышленные строки реестра для отчётов */
const R1_ROWS = [
  { num: 'УБ-2026-000118', date: '18.11.2026', client: 'Б. Касымов', type: 'ОГПО ВТС', channel: 'Мобильное приложение', claimed: 420000, stage: '7. Выплата осуществлена', days: 0, exec: 'А. Ким', cat: 'closed' },
  { num: 'УБ-2026-000119', date: '19.11.2026', client: 'Г. Ли', type: 'Имущество', channel: 'Колл-центр', claimed: 2300000, stage: '4. Осмотр и оценка ущерба', days: 3, exec: 'Е. Жумабаев', cat: 'open' },
  { num: 'УБ-2026-000120', date: '20.11.2026', client: 'С. Омарова', type: 'Несчастный случай', channel: 'Офис', claimed: 600000, stage: '3а. Нужны доп. документы', days: 4, exec: 'А. Ким', cat: 'docs' },
  { num: 'УБ-2026-000121', date: '20.11.2026', client: 'Т. Бекова', type: 'КАСКО', channel: 'WhatsApp', claimed: 980000, stage: '3. Проверка документов', days: 2, exec: 'Д. Нуртаев', cat: 'open' },
  { num: 'УБ-2026-000122', date: '23.11.2026', client: 'Р. Исаев', type: 'ОГПО ВТС', channel: 'Колл-центр', claimed: 350000, stage: '5а. Отказ', days: 0, exec: 'Д. Нуртаев', cat: 'refusal' },
];
const R2_ROWS = [
  { num: 'УБ-2026-000101', client: 'К. Абенов', type: 'ОГПО ВТС', exec: 'А. Ким', dReg: '02.11.2026', dDec: '10.11.2026', dPay: '12.11.2026', rec: 'Выгодоприобретатель', days: 10, claimed: 500000, paid: 480000, notified: true, rating: 5 },
  { num: 'УБ-2026-000105', client: 'М. Серикова', type: 'КАСКО', exec: 'Е. Жумабаев', dReg: '03.11.2026', dDec: '14.11.2026', dPay: '17.11.2026', rec: 'Банк-залогодержатель', days: 14, claimed: 1400000, paid: 1250000, notified: true, rating: 4 },
  { num: 'УБ-2026-000109', client: 'Наследники А. Оспанова', type: 'Несчастный случай', exec: 'Д. Нуртаев', dReg: '05.11.2026', dDec: '19.11.2026', dPay: '21.11.2026', rec: 'Наследники (3)', days: 16, claimed: 3000000, paid: 3000000, notified: false, rating: null },
  { num: 'УБ-2026-000118', client: 'Б. Касымов', type: 'ОГПО ВТС', exec: 'А. Ким', dReg: '18.11.2026', dDec: '24.11.2026', dPay: '25.11.2026', rec: 'Выгодоприобретатель', days: 7, claimed: 420000, paid: 400000, notified: true, rating: 5 },
];
const R3_ROWS = [
  { num: 'УБ-2026-000118', exec: 'А. Ким', dist: 'ok', take: 'ok', reserve: 'ok', report: 'ok', sum: 0, open: false },
  { num: 'УБ-2026-000119', exec: 'Е. Жумабаев', dist: 'ok', take: 'ok', reserve: 'ok', report: 'warn', sum: 2300000, open: true, note: 'отчёт аджастера — срок завтра' },
  { num: 'УБ-2026-000120', exec: 'А. Ким', dist: 'ok', take: 'bad', reserve: 'ok', report: 'na', sum: 600000, open: true, note: 'взято в работу через 6 ч' },
  { num: 'УБ-2026-000121', exec: 'Д. Нуртаев', dist: 'ok', take: 'ok', reserve: 'ok', report: 'na', sum: 980000, open: true },
  { num: 'УБ-2026-000122', exec: 'Д. Нуртаев', dist: 'ok', take: 'ok', reserve: 'ok', report: 'na', sum: 0, open: false },
];

function kpis(list) { return `<div class="kpis">${list.map(([v, l]) => `<div class="kpi"><div class="kpi-v">${v}</div><div class="kpi-l">${l}</div></div>`).join('')}</div>`; }
function groupLine(rows, key) {
  const g = {};
  rows.forEach((r) => { g[r[key]] = (g[r[key]] || 0) + 1; });
  return Object.entries(g).map(([k, v]) => `${esc(k)}: <b>${v}</b>`).join(' · ');
}
const pct = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '—');

function renderReports(cps) {
  const id = curId();
  const cat = id === '7' ? 'closed' : id === '5а' ? 'refusal' : id === '3а' ? 'docs' : 'open';
  const cur1 = { num: CASE.number, date: fmtD(REG), client: CASE.clientShort, type: CASE.type, channel: CASE.channel, claimed: CASE.claimed,
    stage: `${id}. ${STAGES[id].title}`, days: 0, exec: reached('2') ? CASE.specialist.short : '— не распределено', cat, hl: true };
  const r1 = [...R1_ROWS, cur1];
  const n = (c) => r1.filter((r) => r.cat === c).length;
  $('[data-rbody="r1"]').innerHTML =
    kpis([[r1.length, 'Всего заявок'], [n('open') + n('docs'), 'Открыто'], [n('closed'), 'Закрыто с выплатой'], [n('refusal'), 'Отказы'], [n('docs'), 'Ждут документы'], [money(r1.reduce((s, r) => s + r.claimed, 0)), 'Заявлено']]) +
    `<div class="hint">По видам: ${groupLine(r1, 'type')}<br>По каналам: ${groupLine(r1, 'channel')}</div>` +
    `<div class="table-wrap" style="margin-top:10px"><table><thead><tr><th>Номер дела</th><th>Дата обращения</th><th>Клиент</th><th>Вид</th><th>Канал</th><th class="num">Заявлено</th><th>Текущий этап</th><th class="num">Дней на этапе</th><th>Исполнитель</th></tr></thead><tbody>` +
    r1.map((r) => `<tr class="${r.hl ? 'hl' : ''}"><td>${r.num}</td><td>${r.date}</td><td>${esc(r.client)}</td><td>${r.type}</td><td>${r.channel}</td><td class="num">${money(r.claimed)}</td><td>${esc(r.stage)}</td><td class="num">${r.days}</td><td>${esc(r.exec)}</td></tr>`).join('') +
    `</tbody></table></div><div class="hint">Ежедневно и за месяц. Строится из того же реестра дел, что и трекер.</div>`;

  // Отчёт 2
  const r2 = [...R2_ROWS];
  if (reached('7')) {
    r2.push({ num: CASE.number, client: CASE.clientShort, type: CASE.type, exec: CASE.specialist.short, dReg: fmtD(REG), dDec: fmtD(dateOf('5')), dPay: fmtD(dateOf('7')),
      rec: RECIPIENT[S.recipient].label, days: calDays(REG, dateOf('7')), claimed: CASE.claimed, paid: CASE.approved, notified: true, rating: S.rating, hl: true });
  }
  const paid = r2.reduce((s, r) => s + r.paid, 0);
  const claimed = r2.reduce((s, r) => s + r.claimed, 0);
  const rated = r2.filter((r) => r.rating);
  const byRec = {};
  r2.forEach((r) => { const k = r.rec.replace(/ \(\d+\)/, ''); byRec[k] = byRec[k] || { c: 0, s: 0 }; byRec[k].c++; byRec[k].s += r.paid; });
  $('[data-rbody="r2"]').innerHTML =
    kpis([[r2.length, 'Выплат'], [money(paid), 'Выплачено'], [pct(paid, claimed), 'От заявленного'], [(r2.reduce((s, r) => s + r.days, 0) / r2.length).toFixed(1) + ' дн.', 'Средний срок'],
      [pct(r2.filter((r) => r.notified).length, r2.length), 'Клиент оповещён'], [rated.length ? (rated.reduce((s, r) => s + r.rating, 0) / rated.length).toFixed(1) : '—', 'Средняя оценка']]) +
    `<div class="hint">По типам получателя: ${Object.entries(byRec).map(([k, v]) => `${k}: <b>${v.c}</b> на ${money(v.s)}`).join(' · ')}</div>` +
    (reached('7') ? '' : `<div class="hint">Дело ${CASE.number} появится в отчёте после этапа 7${S.scenario === 'refusal' ? ' (в сценарии «Отказ» выплаты нет)' : ''}.</div>`) +
    `<div class="table-wrap" style="margin-top:10px"><table><thead><tr><th>Номер дела</th><th>Клиент</th><th>Вид</th><th>Исполнитель</th><th>Обращение</th><th>Решение</th><th>Выплата</th><th>Получатель выплаты</th><th class="num">Дней</th><th class="num">Заявлено</th><th class="num">Выплачено</th><th>Оповещён</th><th class="num">Оценка</th></tr></thead><tbody>` +
    r2.map((r) => `<tr class="${r.hl ? 'hl' : ''}"><td>${r.num}</td><td>${esc(r.client)}</td><td>${r.type}</td><td>${r.exec}</td><td>${r.dReg}</td><td>${r.dDec}</td><td>${r.dPay}</td><td><b>${esc(r.rec)}</b></td><td class="num">${r.days}</td><td class="num">${money(r.claimed)}</td><td class="num">${money(r.paid)}</td><td>${r.notified ? 'да' : 'нет'}</td><td class="num">${r.rating || '—'}</td></tr>`).join('') +
    `</tbody></table></div><div class="hint">Еженедельно и за месяц.</div>`;

  // Отчёт 3
  const st = Object.fromEntries(cps.map((c) => [c.key, c.st]));
  const cur3 = { num: CASE.number, exec: reached('2') ? CASE.specialist.short : '—', dist: st.dist, take: st.take, reserve: st.reserve, report: st.report,
    sum: currentReserve(), open: !(id === '7' || id === '5а'), hl: true, note: st.reserve === 'bad' ? 'резерв не создан в срок' : st.reserve === 'warn' ? 'резерв под угрозой' : '' };
  const r3 = [...R3_ROWS, cur3];
  const share = (k) => pct(r3.filter((r) => r[k] === 'ok').length, r3.filter((r) => r[k] === 'ok' || r[k] === 'bad').length);
  const attention = r3.filter((r) => ['dist', 'take', 'reserve', 'report'].some((k) => r[k] === 'bad' || r[k] === 'warn'));
  const execs = {};
  r1.forEach((r) => {
    if (!r.exec || r.exec.startsWith('—')) return;
    const e = (execs[r.exec] = execs[r.exec] || { open: 0, closed: 0, bad: 0, days: [] });
    if (r.cat === 'closed' || r.cat === 'refusal') e.closed++; else e.open++;
  });
  r3.forEach((r) => { if (execs[r.exec] && ['dist', 'take', 'reserve', 'report'].some((k) => r[k] === 'bad')) execs[r.exec].bad++; });
  r2.forEach((r) => { if (execs[r.exec]) execs[r.exec].days.push(r.days); });

  $('[data-rbody="r3"]').innerHTML =
    kpis([[share('dist'), 'Распределено в срок'], [share('take'), 'Взято в работу в срок'], [share('reserve'), 'Резерв в срок'], [share('report'), 'Отчёт аджастера в срок'],
      [money(r3.filter((r) => r.open).reduce((s, r) => s + r.sum, 0)), 'Резерв по открытым делам']]) +
    `<div class="r-sub">Требуют внимания сегодня</div>` +
    (attention.length ? `<ul class="small" style="margin:0;padding-left:18px">${attention.map((r) => `<li><b>${r.num}</b> · ${esc(r.exec)}${r.note ? ' — ' + esc(r.note) : ''}</li>`).join('')}</ul>` : '<div class="hint">Нет просрочек</div>') +
    `<div class="r-sub">Светофор по делам</div><div class="table-wrap"><table><thead><tr><th>Номер дела</th><th>Исполнитель</th><th>Распределение</th><th>Взятие в работу</th><th>Резерв</th><th>Отчёт аджастера</th><th class="num">Резерв ₸</th></tr></thead><tbody>` +
    r3.map((r) => `<tr class="${r.hl ? 'hl' : ''}"><td>${r.num}</td><td>${esc(r.exec)}</td><td>${light(r.dist)}</td><td>${light(r.take)}</td><td>${light(r.reserve)}</td><td>${light(r.report)}</td><td class="num">${money(r.sum)}</td></tr>`).join('') +
    `</tbody></table></div>` +
    `<div class="r-sub">Нагрузка по сотрудникам</div><div class="table-wrap"><table><thead><tr><th>Сотрудник</th><th class="num">В работе</th><th class="num">Закрыто</th><th class="num">С нарушением срока</th><th class="num">Средний срок урегулирования</th></tr></thead><tbody>` +
    Object.entries(execs).map(([k, e]) => `<tr><td>${esc(k)}</td><td class="num">${e.open}</td><td class="num">${e.closed}</td><td class="num">${e.bad}</td><td class="num">${e.days.length ? (e.days.reduce((a, b) => a + b, 0) / e.days.length).toFixed(1) + ' дн.' : '—'}</td></tr>`).join('') +
    `</tbody></table></div><div class="hint">Ежедневно, утром.</div>`;
}

function render() { renderClient(); renderStaff(); renderManager(); }

/* ===== События ===== */
$$('.ptab').forEach((b) => b.addEventListener('click', () => {
  $$('.ptab').forEach((x) => x.classList.toggle('active', x === b));
  $$('[data-pbody]').forEach((p) => { p.hidden = p.dataset.pbody !== b.dataset.ptab; });
}));
$$('.rtab').forEach((b) => b.addEventListener('click', () => {
  $$('.rtab').forEach((x) => x.classList.toggle('active', x === b));
  $$('[data-rbody]').forEach((p) => { p.hidden = p.dataset.rbody !== b.dataset.rtab; });
}));
$('#sScenario').addEventListener('click', (e) => {
  const v = e.target.closest('button')?.dataset.v;
  if (!v || S.idx >= 3 || v === S.scenario) return;
  S.scenario = v;
  log(curEntry().date, `Сценарий: ${e.target.textContent}`);
  render();
});
$('#sRecipient').addEventListener('click', (e) => {
  const v = e.target.closest('button')?.dataset.v;
  if (!v || reached('5') || reached('5а') || v === S.recipient) return;
  S.recipient = v;
  log(curEntry().date, `Получатель выплаты: ${RECIPIENT[v].label}`);
  render();
});
$('#btnNext').addEventListener('click', nextStage);
$('#btnShift').addEventListener('click', shiftDeadline);
$('#btnReset').addEventListener('click', reset);
$('#mReserveDelay').addEventListener('change', (e) => {
  if (reached('2')) { e.target.checked = S.reserveDelay; return; }
  S.reserveDelay = e.target.checked;
  render();
});
$('#cUpload').addEventListener('change', (e) => {
  const files = [...e.target.files];
  if (!files.length) return;
  const t = new Date(now().getTime() + 30 * 60 * 1000);
  files.forEach((f) => S.uploads.push({ name: f.name, date: t }));
  log(t, `Клиент загрузил документы через трекер: ${files.map((f) => f.name).join(', ')}${curId() === '3а' ? ' — можно продолжать рассмотрение' : ''}`);
  e.target.value = '';
  render();
});
$('#cStars').addEventListener('click', (e) => {
  const n = Number(e.target.closest('button')?.dataset.star);
  if (!n) return;
  S.rating = n;
  S.messages.push({ ch: 'wa', to: 'client', fromClient: true, date: new Date(now().getTime() + 2 * 3600 * 1000), text: String(n) });
  log(now(), `Оценка клиента: ${n} из 5`);
  render();
});

reset();
