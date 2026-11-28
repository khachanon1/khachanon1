// ==UserScript==
// @name         Smart Service (RAX) Floating Tab Auto-Fill
// @namespace    https://github.com/khachanon1
// @version      0.4.0
// @description  แท็บเล็กๆ บนหน้า Smart Service (RAX) สำหรับวางข้อความรวมแล้วกรอกลงฟอร์มจริงอัตโนมัติ
// @match        https://ecm.pclholding.com/share/page/memo*
// @downloadURL  https://raw.githubusercontent.com/khachanon1/smart-service-rax-autofill/main/smart-service-rax-autofill.user.js
// @updateURL    https://raw.githubusercontent.com/khachanon1/smart-service-rax-autofill/main/smart-service-rax-autofill.user.js
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  if (document.getElementById('rax-tab-container')) return;

  const FIELD_RULES = [
    { key: 'customerName', labels: ['customer name *', 'customer name'] },
    { key: 'customerNameRax', labels: ['customer name (rax)'] },
    { key: 'location', labels: ['location *', 'location'], isSelect: true },
    { key: 'prospectSelect', labels: ['prospect (pre-sale) *', 'prospect (pre-sale)'], isSelect: true },
    { key: 'prospectText', labels: ['prospect (pre-sale) *', 'prospect (pre-sale)'], inputIndex: 1 },
    { key: 'callBy', labels: ['call by *', 'call by'] },
    { key: 'callTel', labels: ['tel. no. *', 'call by'], matchGroup: 'call' },
    { key: 'contactChannel', labels: ['contact channels *', 'contact channels'], isSelect: true },
    { key: 'responseHour', labels: ['response time hour/min'], inputIndex: 0 },
    { key: 'responseMin', labels: ['response time hour/min'], inputIndex: 1 },
    { key: 'contactName', labels: ['contact name'] },
    { key: 'contactTel', labels: ['contact name'], matchGroup: 'contact' },
    { key: 'customerType', labels: ['customer type'], isSelect: true },
    { key: 'customerEmail', labels: ['customer email'] },
    { key: 'customerCcEmail', labels: ['customer cc email'] },
    { key: 'product', labels: ['product'], isSelect: true },
    { key: 'model', labels: ['model'] },
    { key: 'serialNumber', labels: ['serial number'] },
    { key: 'warrantyExpired', labels: ['warranty expired'] },
    { key: 'jobDetail', labels: ['job detail *', 'job detail'] },
    { key: 'company', labels: ['company *', 'company'], isSelect: true },
    { key: 'department', labels: ['department *', 'department'], isSelect: true },
    { key: 'priority', labels: ['priority *', 'priority'], isSelect: true },
    { key: 'issueDate', labels: ['issue date *', 'issue date'] },
    { key: 'issueHour', labels: ['hour/min *', 'issue date'], inputIndex: 0 },
    { key: 'issueMin', labels: ['hour/min *', 'issue date'], inputIndex: 1 },
    { key: 'assignTo', labels: ['assign to *', 'assign to'], isSelect: true },
    { key: 'messageToAssignment', labels: ['message to assignment'] }
  ];

  function normalizeText(str) {
    return (str || '').toString().trim().toLowerCase().replace(/\s+/g, ' ');
  }

  function getAccessibleDocuments() {
    const docs = [document];
    const iframes = Array.from(document.querySelectorAll('iframe'));
    for (const frame of iframes) {
      try {
        const frameDoc = frame.contentDocument || frame.contentWindow?.document;
        if (frameDoc && frameDoc.body) docs.push(frameDoc);
      } catch (_) {}
    }
    return docs;
  }

  function dispatchFormEvents(el) {
    if (!el) return;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));
  }

  function setInputValue(el, value) {
    if (!el || value === undefined || value === null || value === '') return false;
    el.focus();
    el.value = String(value);
    dispatchFormEvents(el);
    return true;
  }

  function setSelectValue(selectEl, targetValue) {
    if (!selectEl || !targetValue) return false;
    const normTarget = normalizeText(targetValue);
    const options = Array.from(selectEl.options || []);

    let matched = options.find(
      (opt) => normalizeText(opt.textContent) === normTarget || normalizeText(opt.value) === normTarget
    );

    if (!matched) {
      matched = options.find((opt) => {
        const txt = normalizeText(opt.textContent);
        const val = normalizeText(opt.value);
        return opt.value !== '' && (txt.includes(normTarget) || normTarget.includes(txt) || val.includes(normTarget));
      });
    }

    if (!matched) return false;
    selectEl.focus();
    selectEl.value = matched.value;
    dispatchFormEvents(selectEl);
    return true;
  }

  function findControlsNearLabel(labelText, isSelect = false) {
    const target = normalizeText(labelText);
    const docs = getAccessibleDocuments();
    const selector = isSelect
      ? 'select'
      : 'input:not([type="hidden"]):not([type="button"]):not([type="submit"]), textarea';

    for (const doc of docs) {
      const candidates = Array.from(doc.querySelectorAll('td, th, label, span, div, p'));
      for (const cell of candidates) {
        const ownText = normalizeText(cell.innerText || cell.textContent);
        if (!ownText || ownText.length > 80) continue;

        if (ownText === target || ownText.startsWith(target)) {
          const row = cell.closest('tr') || cell.parentElement;
          if (!row) continue;

          const controls = Array.from(row.querySelectorAll(selector)).filter(
            (el) => !el.closest('#rax-tab-container') && !el.disabled
          );
          if (controls.length > 0) return controls;
        }
      }
    }
    return [];
  }

  function parseRawText(rawText) {
    const data = {};
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const keyAliases = [
      { key: 'customerName', aliases: ['customer', 'customer name', 'ลูกค้า', 'ชื่อลูกค้า', 'รพ.', 'โรงพยาบาล', 'บริษัท'] },
      { key: 'customerNameRax', aliases: ['customer (rax)', 'customer name (rax)', 'rax name'] },
      { key: 'location', aliases: ['location', 'site', 'สาขา', 'สถานที่'] },
      { key: 'prospectSelect', aliases: ['prospect', 'pre-sale', 'presale'] },
      { key: 'prospectText', aliases: ['prospect detail', 'pre-sale detail', 'project', 'โครงการ'] },
      { key: 'callBy', aliases: ['call by', 'ผู้แจ้ง', 'คนแจ้ง'] },
      { key: 'callTel', aliases: ['call tel', 'caller tel', 'เบอร์ผู้แจ้ง', 'โทรผู้แจ้ง'] },
      { key: 'contactChannel', aliases: ['contact channel', 'contact channels', 'channel', 'ช่องทาง', 'ช่องทางติดต่อ'] },
      { key: 'responseTime', aliases: ['response time', 'sla'] },
      { key: 'contactName', aliases: ['contact name', 'ผู้ติดต่อ', 'ชื่อผู้ติดต่อ'] },
      { key: 'contactTel', aliases: ['contact tel', 'เบอร์ติดต่อ', 'โทรติดต่อ'] },
      { key: 'customerType', aliases: ['customer type', 'ประเภทลูกค้า'] },
      { key: 'customerEmail', aliases: ['customer email', 'email', 'อีเมล'] },
      { key: 'customerCcEmail', aliases: ['cc email', 'cc'] },
      { key: 'product', aliases: ['product', 'ระบบ', 'สินค้า'] },
      { key: 'model', aliases: ['model', 'รุ่น'] },
      { key: 'serialNumber', aliases: ['serial', 'serial no', 'serial number', 's/n', 'sn'] },
      { key: 'warrantyExpired', aliases: ['warranty', 'warranty expired', 'หมดประกัน'] },
      { key: 'jobDetail', aliases: ['job detail', 'detail', 'อาการ', 'รายละเอียด', 'ปัญหา', 'issue'] },
      { key: 'company', aliases: ['company', 'บริษัทผู้ให้บริการ'] },
      { key: 'department', aliases: ['department', 'แผนก', 'dept'] },
      { key: 'priority', aliases: ['priority', 'ความเร่งด่วน', 'ความสำคัญ'] },
      { key: 'issueDate', aliases: ['issue date', 'วันที่แจ้ง', 'วันที่'] },
      { key: 'issueTime', aliases: ['issue time', 'เวลาแจ้ง', 'เวลา'] },
      { key: 'assignTo', aliases: ['assign to', 'assign', 'ผู้รับผิดชอบ', 'มอบหมาย'] },
      { key: 'messageToAssignment', aliases: ['message to assignment', 'assignment note', 'หมายเหตุถึงผู้รับงาน', 'note'] }
    ];

    let activeKey = null;

    for (const line of lines) {
      const sepMatch = line.match(/^([^:=]+?)\s*[:=]\s*(.+)$/);
      if (sepMatch) {
        const rawLabel = normalizeText(sepMatch[1]);
        const val = sepMatch[2].trim();

        const matchedAlias = keyAliases.find((item) =>
          item.aliases.some((alias) => rawLabel === alias || rawLabel.startsWith(alias + ' ') || alias.startsWith(rawLabel))
        );

        if (matchedAlias) {
          activeKey = matchedAlias.key;
          data[activeKey] = data[activeKey] ? `${data[activeKey]}\n${val}` : val;
          continue;
        }
      }

      if (activeKey === 'jobDetail' || activeKey === 'messageToAssignment') {
        data[activeKey] = `${data[activeKey]}\n${line}`;
      } else if (!data.jobDetail) {
        data.jobDetail = line;
        activeKey = 'jobDetail';
      } else {
        data.jobDetail = `${data.jobDetail}\n${line}`;
      }
    }

    if (!data.customerEmail) {
      const emailMatch = rawText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
      if (emailMatch) data.customerEmail = emailMatch[0];
    }

    const phones = rawText.match(/(?:\+66|0)\d[\d\s-]{7,11}/g) || [];
    if (!data.callTel && phones[0]) data.callTel = phones[0].trim();
    if (!data.contactTel && phones[1]) data.contactTel = phones[1].trim();

    if (data.responseTime) {
      const hm = data.responseTime.match(/(\d+)\s*(?::|h|hr|ชั่วโมง)?\s*(\d+)?/i);
      if (hm) {
        data.responseHour = hm[1] || '0';
        data.responseMin = hm[2] || '0';
      }
    }

    if (data.issueTime) {
      const tm = data.issueTime.match(/(\d{1,2})\s*[:.]\s*(\d{1,2})/);
      if (tm) {
        data.issueHour = String(Number(tm[1]));
        data.issueMin = String(Number(tm[2]));
      }
    }

    return data;
  }

  function applyParsedDataToForm(parsed) {
    const report = { filled: [], skipped: [] };

    for (const rule of FIELD_RULES) {
      const val = parsed[rule.key];
      if (!val) continue;

      const controls =
        findControlsNearLabel(rule.labels[0], Boolean(rule.isSelect)) ||
        (rule.labels[1] ? findControlsNearLabel(rule.labels[1], Boolean(rule.isSelect)) : []);

      let targetEl = null;
      if (rule.matchGroup === 'call' || rule.matchGroup === 'contact') {
        const allInputsInRow = findControlsNearLabel(rule.labels[0], false);
        targetEl = allInputsInRow.length > 1 ? allInputsInRow[allInputsInRow.length - 1] : allInputsInRow[0];
      } else if (typeof rule.inputIndex === 'number') {
        targetEl = controls[rule.inputIndex];
      } else {
        targetEl = controls[0];
      }

      if (!targetEl) {
        report.skipped.push(rule.key);
        continue;
      }

      const ok = rule.isSelect ? setSelectValue(targetEl, val) : setInputValue(targetEl, val);
      if (ok) {
        report.filled.push(rule.key);
      } else {
        report.skipped.push(rule.key);
      }
    }

    return report;
  }

  // สร้างแท็บเล็กๆ เกาะขอบขวาของหน้าจอ
  const container = document.createElement('div');
  container.id = 'rax-tab-container';
  Object.assign(container.style, {
    position: 'fixed',
    top: '120px',
    right: '0px',
    zIndex: '999999',
    display: 'flex',
    alignItems: 'flex-start',
    fontFamily: 'Tahoma, sans-serif',
    fontSize: '12px'
  });

  const tabHandle = document.createElement('button');
  tabHandle.id = 'rax-tab-handle';
  tabHandle.textContent = 'กรอกรวม';
  Object.assign(tabHandle.style, {
    writingMode: 'vertical-rl',
    padding: '10px 6px',
    background: '#b91c1c',
    color: '#ffffff',
    border: '1px solid #991b1b',
    borderRight: 'none',
    borderTopLeftRadius: '8px',
    borderBottomLeftRadius: '8px',
    fontWeight: 'bold',
    cursor: 'pointer',
    boxShadow: '-2px 2px 8px rgba(0,0,0,0.2)'
  });

  const drawer = document.createElement('div');
  drawer.id = 'rax-tab-drawer';
  Object.assign(drawer.style, {
    width: '340px',
    background: '#ffffff',
    color: '#111827',
    border: '1px solid #cbd5e1',
    borderRight: 'none',
    borderBottomLeftRadius: '8px',
    padding: '10px',
    boxShadow: '-4px 4px 16px rgba(0,0,0,0.2)',
    display: 'none'
  });

  drawer.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
      <strong style="color:#991b1b;">ใส่รายละเอียดรวม (RAX)</strong>
      <button id="rax-tab-close" style="background:none;border:none;font-size:14px;cursor:pointer;">✕</button>
    </div>
    <textarea id="rax-tab-input" rows="9" placeholder="วางข้อความรวมๆ ที่นี่ เช่น:
Customer Name: ...
Location: ...
Call By: ...
Tel: ...
Priority: ...
Job Detail: ..." style="width:100%;box-sizing:border-box;padding:6px;border:1px solid #94a3b8;border-radius:4px;font-size:12px;"></textarea>
    <div style="display:flex;gap:6px;margin-top:8px;">
      <button id="rax-tab-fill" style="flex:1;padding:6px 10px;border:none;border-radius:4px;background:#16a34a;color:#fff;font-weight:bold;cursor:pointer;">กรอกลงเว็บทันที</button>
      <button id="rax-tab-clear" style="padding:6px 8px;border:1px solid #cbd5e1;border-radius:4px;background:#f8fafc;cursor:pointer;">ล้าง</button>
    </div>
    <div id="rax-tab-status" style="margin-top:8px;font-size:11px;color:#334155;line-height:1.4;"></div>
  `;

  container.appendChild(tabHandle);
  container.appendChild(drawer);
  document.body.appendChild(container);

  tabHandle.addEventListener('click', () => {
    drawer.style.display = drawer.style.display === 'none' ? 'block' : 'none';
  });

  drawer.querySelector('#rax-tab-close').addEventListener('click', () => {
    drawer.style.display = 'none';
  });

  drawer.querySelector('#rax-tab-clear').addEventListener('click', () => {
    drawer.querySelector('#rax-tab-input').value = '';
    drawer.querySelector('#rax-tab-status').textContent = '';
  });

  drawer.querySelector('#rax-tab-fill').addEventListener('click', () => {
    const raw = drawer.querySelector('#rax-tab-input').value;
    const parsed = parseRawText(raw);
    const result = applyParsedDataToForm(parsed);
    drawer.querySelector('#rax-tab-status').innerHTML =
      `<strong>กรอกแล้ว (${result.filled.length}):</strong> ${result.filled.join(', ') || '-'}<br>` +
      `<strong>ไม่เข้า (${result.skipped.length}):</strong> ${result.skipped.join(', ') || '-'}`;
  });
})();
